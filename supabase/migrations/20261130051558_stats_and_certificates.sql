begin;

-- «Платформа в цифрах» (public totals, no names) and course certificates with a public check by code.
--
-- Owner only (SQL editor):
--   select mathuni_certificates.set_revoked('MU7K3P9QXA', true);   -- revoke
--   select mathuni_certificates.set_revoked('MU7K3P9QXA', false);  -- restore

-- ───────────── Certificates ─────────────

create schema if not exists mathuni_certificates;
revoke all on schema mathuni_certificates from public, anon, authenticated;
grant usage on schema mathuni_certificates to anon, authenticated;

create table mathuni_certificates.certificates (
  -- 10 characters without look-alikes; shown as MU-XXXXX-XXXXX.
  code text primary key check (code ~ '^[A-HJKMNP-Z2-9]{10}$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null references public.course_catalog(course_id),
  holder_name text not null check (char_length(holder_name) between 2 and 80),
  lesson_count integer not null check (lesson_count > 0),
  course_minutes integer not null default 0 check (course_minutes >= 0),
  issued_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (user_id, course_id)
);

alter table mathuni_certificates.certificates enable row level security;
revoke all on all tables in schema mathuni_certificates from public, anon, authenticated;

create function mathuni_certificates.clean_text(p_text text)
returns text language sql immutable set search_path = ''
as $$
  select nullif(btrim(regexp_replace(coalesce(p_text, ''), '[[:space:][:cntrl:]]+', ' ', 'g')), '');
$$;

-- "mu-7k3p9-qxa2c", "MU7K3P9QXA2C", "7K3P9QXA2C" → "7K3P9QXA2C"; anything else becomes null.
create function mathuni_certificates.clean_code(p_code text)
returns text language sql immutable set search_path = ''
as $$
  select c from (
    select case when length(x) = 12 and left(x, 2) = 'MU' then substr(x, 3) else x end as c
    from (select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) as x) raw
  ) y
  where c ~ '^[A-HJKMNP-Z2-9]{10}$';
$$;

-- 10 characters from the random bytes of a v4 UUID (bytes 6 and 8 carry version and variant bits).
create function mathuni_certificates.new_code()
returns text language plpgsql volatile set search_path = ''
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_bytes bytea := uuid_send(gen_random_uuid());
  v_code text := '';
  v_pos integer;
begin
  foreach v_pos in array array[0, 1, 2, 3, 4, 5, 7, 9, 10, 11] loop
    v_code := v_code || substr(v_alphabet, 1 + get_byte(v_bytes, v_pos) % 31, 1);
  end loop;
  return v_code;
end;
$$;

-- Minutes in the course, counted like the teacher report: every minute in the Mathematics 1 section belongs to it.
create function mathuni_certificates.course_minutes(p_uid uuid, p_course text)
returns integer language sql stable set search_path = ''
as $$
  select count(*)::integer from mathuni_activity.minutes m
  where not m.is_guest and m.visitor_id = p_uid
    and (m.course_id = p_course or (p_course = 'math1' and m.screen = 'math1'));
$$;

create function mathuni_certificates.mine()
returns jsonb language sql stable security definer set search_path = ''
as $$
  with me as (select auth.uid() as uid)
  select case when me.uid is null then null else jsonb_build_object(
    'username', (select p.username from public.profiles p where p.id = me.uid),
    'certificates', coalesce((
      select jsonb_agg(jsonb_build_object(
          'code', c.code, 'course_id', c.course_id, 'holder_name', c.holder_name, 'lesson_count', c.lesson_count,
          'course_minutes', c.course_minutes, 'issued_at', c.issued_at, 'revoked', c.revoked_at is not null
        ) order by c.issued_at)
      from mathuni_certificates.certificates c where c.user_id = me.uid
    ), '[]'::jsonb),
    'progress', coalesce((
      select jsonb_agg(jsonb_build_object('course_id', k.course_id, 'total', k.lesson_count, 'done', coalesce(x.done, 0))
                       order by k.course_id)
      from public.course_catalog k
      left join (
        select l.course_id, count(*) as done
        from public.lesson_progress l join public.course_catalog c on c.course_id = l.course_id
        where l.user_id = me.uid and l.completed and l.lesson_index >= 0 and l.lesson_index < c.lesson_count
        group by l.course_id
      ) x on x.course_id = k.course_id
    ), '[]'::jsonb)
  ) end
  from me;
$$;

-- Issued once per course when every lesson is marked done. The name cannot be changed afterwards,
-- so a printed certificate always matches the check page.
create function mathuni_certificates.issue(p_course text, p_name text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := mathuni_certificates.clean_text(p_name);
  v_total integer;
  v_done integer;
  v_try integer := 0;
begin
  if v_uid is null then raise exception 'sign-in required' using errcode = '42501'; end if;
  select c.lesson_count into v_total from public.course_catalog c where c.course_id = p_course;
  if v_total is null then raise exception 'invalid course' using errcode = '22023'; end if;
  if exists (select 1 from mathuni_certificates.certificates c where c.user_id = v_uid and c.course_id = p_course) then
    return mathuni_certificates.mine();
  end if;
  if v_name is null or char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception 'invalid name' using errcode = '22023';
  end if;
  select count(*) into v_done from public.lesson_progress l
  where l.user_id = v_uid and l.course_id = p_course and l.completed and l.lesson_index >= 0 and l.lesson_index < v_total;
  if v_done < v_total then raise exception 'course not finished' using errcode = '22023'; end if;

  loop
    begin
      insert into mathuni_certificates.certificates (code, user_id, course_id, holder_name, lesson_count, course_minutes)
      values (mathuni_certificates.new_code(), v_uid, p_course, v_name, v_total,
              mathuni_certificates.course_minutes(v_uid, p_course));
      exit;
    exception when unique_violation then
      -- A second request for the same course won the race: return what it created.
      if exists (select 1 from mathuni_certificates.certificates c where c.user_id = v_uid and c.course_id = p_course) then
        exit;
      end if;
      v_try := v_try + 1;
      if v_try >= 10 then raise exception 'could not create a unique code'; end if;
    end;
  end loop;
  return mathuni_certificates.mine();
end;
$$;

-- Public check: what the certificate says, or null for an unknown code.
create function mathuni_certificates.verify(p_code text)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'code', c.code, 'course_id', c.course_id, 'holder_name', c.holder_name, 'lesson_count', c.lesson_count,
    'course_minutes', c.course_minutes, 'issued_at', c.issued_at, 'revoked', c.revoked_at is not null
  )
  from mathuni_certificates.certificates c
  where c.code = mathuni_certificates.clean_code(p_code);
$$;

create function mathuni_certificates.set_revoked(p_code text, p_revoked boolean default true)
returns text language plpgsql set search_path = ''
as $$
declare
  v_code text := mathuni_certificates.clean_code(p_code);
begin
  update mathuni_certificates.certificates c
  set revoked_at = case when coalesce(p_revoked, true) then coalesce(c.revoked_at, now()) end
  where c.code = v_code;
  if not found then raise exception 'no certificate %', p_code using errcode = 'P0002'; end if;
  return format('%s is %s', v_code, case when coalesce(p_revoked, true) then 'revoked' else 'valid' end);
end;
$$;

-- ───────────── Platform totals ─────────────

create function mathuni_activity.platform_stats(p_tz text default 'UTC')
returns jsonb language sql stable security definer set search_path = ''
as $$
  with settings as (
    select mathuni_activity.safe_tz(p_tz) as tz
  ), this_week as (
    select date_trunc('week', now() at time zone s.tz)::date as monday from settings s
  ), weeks as (
    select (w.monday - 7 * g.n)::date as start
    from this_week w cross join generate_series(0, 11) as g(n)
  ), week_minutes as (
    select date_trunc('week', m.minute at time zone s.tz)::date as start,
           count(*) as total, count(*) filter (where m.study) as study
    from mathuni_activity.minutes m cross join settings s cross join this_week w
    where m.minute >= ((w.monday - 77)::timestamp at time zone s.tz)
    group by 1
  ), done as (
    select l.user_id, l.course_id, l.lesson_index
    from public.lesson_progress l
    join public.course_catalog c on c.course_id = l.course_id
    where l.completed and l.lesson_index >= 0 and l.lesson_index < c.lesson_count
  ), quizzes as (
    select count(*) as attempts, coalesce(sum(q.score), 0) as score, coalesce(sum(q.total), 0) as total
    from public.quiz_attempts q where q.total > 0
  ), minutes as (
    select count(*) as total,
           count(*) filter (where m.study) as study,
           count(*) filter (where m.screen = 'math1' or m.course_id = 'math1') as math1,
           min(m.minute) as since
    from mathuni_activity.minutes m
  ), recent as (
    select count(distinct (m.is_guest, m.visitor_id)) as learners
    from mathuni_activity.minutes m
    where m.study and m.minute >= now() - interval '30 days'
  )
  select jsonb_build_object(
    'generated_at', now(),
    'since', (select since from minutes),
    'accounts', (select count(*) from public.profiles),
    'visitors', (select count(*) from mathuni_activity.visitors),
    'learners_30', (select learners from recent),
    'study_minutes', (select study from minutes),
    'site_minutes', (select total from minutes),
    'lessons_done', (select count(*) from done),
    'quiz_attempts', (select attempts from quizzes),
    'quiz_average', (select case when total > 0 then round(100.0 * score / total)::integer end from quizzes),
    'certificates', (select count(*) from mathuni_certificates.certificates c where c.revoked_at is null),
    'weeks', (
      select jsonb_agg(jsonb_build_object('start', w.start, 'study', coalesce(x.study, 0), 'total', coalesce(x.total, 0))
                       order by w.start)
      from weeks w left join week_minutes x on x.start = w.start
    ),
    'math1', jsonb_build_object(
      'minutes', (select math1 from minutes),
      'learners', (select count(distinct d.user_id) from done d where d.course_id = 'math1'),
      'finished', (
        select count(*) from (
          select d.user_id from done d where d.course_id = 'math1'
          group by d.user_id
          having count(*) = (select c.lesson_count from public.course_catalog c where c.course_id = 'math1')
        ) f
      ),
      'lectures', (
        select jsonb_agg(coalesce(x.learners, 0) order by g.i)
        from public.course_catalog c
        cross join lateral generate_series(0, c.lesson_count - 1) as g(i)
        left join (
          select d.lesson_index, count(*) as learners from done d where d.course_id = 'math1' group by d.lesson_index
        ) x on x.lesson_index = g.i
        where c.course_id = 'math1'
      )
    ),
    'courses', (
      select jsonb_agg(jsonb_build_object(
          'course_id', c.course_id, 'lesson_count', c.lesson_count,
          'lessons_done', coalesce(x.lessons, 0), 'learners', coalesce(x.learners, 0)
        ) order by c.course_id)
      from public.course_catalog c
      left join (
        select d.course_id, count(*) as lessons, count(distinct d.user_id) as learners from done d group by d.course_id
      ) x on x.course_id = c.course_id
    )
  );
$$;

-- ───────────── Data API wrappers ─────────────

create function public.platform_stats(p_tz text default 'UTC')
returns jsonb language sql stable security invoker set search_path = ''
as $$ select mathuni_activity.platform_stats(p_tz); $$;

create function public.my_certificates()
returns jsonb language sql stable security invoker set search_path = ''
as $$ select mathuni_certificates.mine(); $$;

create function public.issue_certificate(p_course text, p_name text)
returns jsonb language sql security invoker set search_path = ''
as $$ select mathuni_certificates.issue(p_course, p_name); $$;

create function public.verify_certificate(p_code text)
returns jsonb language sql stable security invoker set search_path = ''
as $$ select mathuni_certificates.verify(p_code); $$;

revoke execute on all functions in schema mathuni_certificates from public, anon, authenticated;
revoke execute on function mathuni_activity.platform_stats(text), public.platform_stats(text),
  public.my_certificates(), public.issue_certificate(text, text), public.verify_certificate(text)
  from public, anon, authenticated;

grant execute on function mathuni_activity.platform_stats(text), public.platform_stats(text),
  mathuni_certificates.verify(text), public.verify_certificate(text)
  to anon, authenticated;
grant execute on function mathuni_certificates.mine(), mathuni_certificates.issue(text, text),
  public.my_certificates(), public.issue_certificate(text, text)
  to authenticated;

create index if not exists lesson_progress_course_done_idx on public.lesson_progress (course_id, user_id) where completed;

commit;
