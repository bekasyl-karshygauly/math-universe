begin;

-- Lecture tests checked on the server: a lecture of «Математика 1» counts as finished only after a passed
-- test (70 % or more), a certificate of the other courses needs a passed quiz on the course topic,
-- and the teacher report shows the results per lecture and the questions a group gets wrong.
--
-- The answer keys must match `test` in src/data/math1 (same number of questions, same order; the answer is the
-- index of the option in the data, before the page shuffles it). After changing a test, update its key:
--   update mathuni_tests.answer_keys set answers = '{0,0,0,0,0}' where course_id = 'math1' and lesson_index = 8;

create schema if not exists mathuni_tests;
revoke all on schema mathuni_tests from public, anon, authenticated;
grant usage on schema mathuni_tests to authenticated;

create table mathuni_tests.answer_keys (
  course_id text not null references public.course_catalog(course_id),
  lesson_index integer not null check (lesson_index >= 0),
  answers integer[] not null check (cardinality(answers) between 1 and 50),
  primary key (course_id, lesson_index)
);

-- Every attempt is kept: the first one shows what the student knew before seeing the explanations.
create table mathuni_tests.attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null,
  lesson_index integer not null,
  answers integer[] not null,
  score integer not null check (score >= 0 and score <= total),
  total integer not null check (total > 0),
  passed boolean not null,
  created_at timestamptz not null default now(),
  foreign key (course_id, lesson_index) references mathuni_tests.answer_keys(course_id, lesson_index)
);
create index attempts_user_lesson_idx on mathuni_tests.attempts (user_id, course_id, lesson_index, id);
create index attempts_lesson_idx on mathuni_tests.attempts (course_id, lesson_index);

alter table mathuni_tests.answer_keys enable row level security;
alter table mathuni_tests.attempts enable row level security;
revoke all on all tables in schema mathuni_tests from public, anon, authenticated;

-- 7 questions in lectures 1–3 and 8, 6 in lectures 4–7, 4 in lectures 9–15; the first option is the right one.
insert into mathuni_tests.answer_keys (course_id, lesson_index, answers)
select 'math1', n - 1, array_fill(0, array[case when n in (1, 2, 3, 8) then 7 when n <= 7 then 6 else 4 end])
from generate_series(1, 15) as n;

-- Same rule as MATH1_PASS_PERCENT in src/data/math1/constants.ts.
create function mathuni_tests.is_pass(p_score integer, p_total integer)
returns boolean language sql immutable set search_path = ''
as $$ select p_total > 0 and p_score * 100 >= p_total * 70; $$;

-- Grades the answers, stores the attempt and marks the lesson finished when the test is passed.
create function mathuni_tests.submit(p_course text, p_lesson integer, p_answers integer[])
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_key integer[];
  v_total integer;
  v_score integer;
  v_passed boolean;
  v_profile public.profiles;
begin
  if v_uid is null then raise exception 'sign-in required' using errcode = '42501'; end if;
  select k.answers into v_key from mathuni_tests.answer_keys k
  where k.course_id = p_course and k.lesson_index = p_lesson;
  if v_key is null then raise exception 'unknown test' using errcode = '22023'; end if;
  v_total := cardinality(v_key);
  -- An old page may still have a different number of questions.
  if p_answers is null or cardinality(p_answers) <> v_total then
    raise exception 'test changed' using errcode = '22023';
  end if;
  if array_ndims(p_answers) <> 1 or exists (select 1 from unnest(p_answers) as a where a is null or a not between 0 and 20) then
    raise exception 'invalid answers' using errcode = '22023';
  end if;

  select count(*) filter (where x.answer = x.expected) into v_score
  from unnest(p_answers, v_key) as x(answer, expected);
  v_passed := mathuni_tests.is_pass(v_score, v_total);

  insert into mathuni_tests.attempts (user_id, course_id, lesson_index, answers, score, total, passed)
  values (v_uid, p_course, p_lesson, p_answers, v_score, v_total, v_passed);

  if v_passed then
    v_profile := public.set_lesson_progress(p_course, p_lesson, true);
  else
    v_profile := public._grant_xp(v_uid, 0);
  end if;
  return jsonb_build_object('score', v_score, 'total', v_total, 'passed', v_passed, 'profile', to_jsonb(v_profile));
end;
$$;

-- A lesson with a test cannot be marked finished any other way. A trigger, so that running
-- supabase_schema.sql again (it redefines set_lesson_progress) does not remove the rule.
create function mathuni_tests.require_pass()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.completed
    and exists (select 1 from mathuni_tests.answer_keys k
                where k.course_id = new.course_id and k.lesson_index = new.lesson_index)
    and not exists (select 1 from mathuni_tests.attempts a
                    where a.user_id = new.user_id and a.course_id = new.course_id
                      and a.lesson_index = new.lesson_index and a.passed)
  then
    raise exception 'test not passed' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger lesson_progress_require_pass
  before insert or update of completed on public.lesson_progress
  for each row execute function mathuni_tests.require_pass();

-- ───────────── Certificates ─────────────

-- Courses without lecture tests: the best quiz on the course topic with at least 4 questions
-- (the smallest question bank has 4). Null for courses whose lessons have their own tests.
create function mathuni_tests.course_quiz(p_uid uuid, p_course text)
returns jsonb language sql stable set search_path = ''
as $$
  select case when not exists (select 1 from mathuni_tests.answer_keys k where k.course_id = p_course) then (
    select jsonb_build_object(
      'best', max(floor(100.0 * q.score / q.total)::integer),
      'passed', coalesce(bool_or(mathuni_tests.is_pass(q.score, q.total)), false))
    from public.quiz_attempts q
    where q.user_id = p_uid and q.topic = p_course and q.total >= 4
  ) end;
$$;

-- As before, plus the quiz result of each course.
create or replace function mathuni_certificates.mine()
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
      select jsonb_agg(jsonb_build_object('course_id', k.course_id, 'total', k.lesson_count, 'done', coalesce(x.done, 0),
                                         'quiz', mathuni_tests.course_quiz(me.uid, k.course_id))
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

-- As before, plus the course quiz.
create or replace function mathuni_certificates.issue(p_course text, p_name text)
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
  if not coalesce((mathuni_tests.course_quiz(v_uid, p_course) ->> 'passed')::boolean, true) then
    raise exception 'test not passed' using errcode = '22023';
  end if;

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

-- ───────────── Teacher report ─────────────

-- As before, plus lecture tests per student and mistakes per question.
create or replace function mathuni_teaching.report(p_group uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_group mathuni_teaching.groups := mathuni_teaching.own_group(p_group);
  v_lessons integer;
begin
  select c.lesson_count into v_lessons from public.course_catalog c where c.course_id = v_group.course_id;
  return jsonb_build_object(
    'group', jsonb_build_object(
      'id', v_group.id, 'name', v_group.name, 'course_id', v_group.course_id, 'code', v_group.code,
      'created_at', v_group.created_at, 'lesson_count', v_lessons),
    'generated_at', now(),
    'students', coalesce((
      select jsonb_agg(jsonb_build_object(
          'user_id', m.user_id,
          'name', m.display_name,
          'username', p.username,
          'joined_at', m.joined_at,
          'lessons', lp.lessons,
          'quiz_attempts', q.attempts,
          'quiz_score', q.score,
          'quiz_total', q.total,
          'quiz_best', q.best,
          'quiz_last', q.last_at,
          'tests', lt.tests,
          'study_7', t.study_7, 'course_7', t.course_7, 'total_7', t.total_7,
          'study_30', t.study_30, 'course_30', t.course_30, 'total_30', t.total_30,
          'last_active', greatest(lm.last_minute, p.last_active, lp.last_at, q.last_at)
        ) order by m.display_name, m.user_id)
      from mathuni_teaching.members m
      left join public.profiles p on p.id = m.user_id
      cross join lateral (
        select coalesce(jsonb_agg(l.lesson_index order by l.lesson_index), '[]'::jsonb) as lessons,
               max(l.updated_at) as last_at
        from public.lesson_progress l
        where l.user_id = m.user_id and l.course_id = v_group.course_id and l.completed
          and l.lesson_index >= 0 and l.lesson_index < v_lessons
      ) lp
      cross join lateral (
        select count(*) as attempts, coalesce(sum(a.score), 0) as score, coalesce(sum(a.total), 0) as total,
               max(round(100.0 * a.score / a.total)::integer) as best, max(a.created_at) as last_at
        from public.quiz_attempts a
        where a.user_id = m.user_id and a.total > 0
      ) q
      cross join lateral (
        -- Lecture tests of this course: the first and the best result, percent.
        select coalesce(jsonb_agg(jsonb_build_object(
                 'lesson', s.lesson_index, 'attempts', s.attempts, 'first', s.first, 'best', s.best,
                 'passed', s.passed, 'last', s.last_at) order by s.lesson_index), '[]'::jsonb) as tests
        from (
          select a.lesson_index, count(*) as attempts,
                 (array_agg(floor(100.0 * a.score / a.total)::integer order by a.id))[1] as first,
                 max(floor(100.0 * a.score / a.total)::integer) as best,
                 bool_or(a.passed) as passed, max(a.created_at) as last_at
          from mathuni_tests.attempts a
          where a.user_id = m.user_id and a.course_id = v_group.course_id
          group by a.lesson_index
        ) s
      ) lt
      cross join lateral (
        -- Mathematics 1 has its own section: every minute there belongs to the course,
        -- including video, trainer and variants, which carry no lesson.
        select count(*) filter (where x.minute >= now() - interval '7 days') as total_7,
               count(*) filter (where x.study and x.minute >= now() - interval '7 days') as study_7,
               count(*) filter (where x.minute >= now() - interval '7 days' and (x.course_id = v_group.course_id
                 or (v_group.course_id = 'math1' and x.screen = 'math1'))) as course_7,
               count(*) as total_30,
               count(*) filter (where x.study) as study_30,
               count(*) filter (where x.course_id = v_group.course_id
                 or (v_group.course_id = 'math1' and x.screen = 'math1')) as course_30
        from mathuni_activity.minutes x
        where not x.is_guest and x.visitor_id = m.user_id and x.minute >= now() - interval '30 days'
      ) t
      cross join lateral (
        select max(y.minute) as last_minute
        from mathuni_activity.minutes y
        where not y.is_guest and y.visitor_id = m.user_id
      ) lm
      where m.group_id = v_group.id
    ), '[]'::jsonb),
    -- Mistakes per question in the first attempts of the current members.
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
          'lesson', w.lesson_index, 'question', w.question, 'answered', w.answered, 'wrong', w.wrong
        ) order by w.lesson_index, w.question)
      from (
        select f.lesson_index, (x.position - 1)::integer as question, count(*) as answered,
               count(*) filter (where x.answer <> x.expected) as wrong
        from (
          select distinct on (a.user_id, a.lesson_index) a.lesson_index, a.answers
          from mathuni_tests.attempts a
          join mathuni_teaching.members m on m.user_id = a.user_id and m.group_id = v_group.id
          where a.course_id = v_group.course_id
          order by a.user_id, a.lesson_index, a.id
        ) f
        join mathuni_tests.answer_keys k
          on k.course_id = v_group.course_id and k.lesson_index = f.lesson_index
          and cardinality(k.answers) = cardinality(f.answers)
        cross join lateral unnest(f.answers, k.answers) with ordinality as x(answer, expected, position)
        group by f.lesson_index, x.position
      ) w
    ), '[]'::jsonb)
  );
end;
$$;

-- ───────────── Data API wrapper ─────────────

create function public.submit_lesson_test(p_course text, p_lesson integer, p_answers integer[])
returns jsonb language sql security invoker set search_path = ''
as $$ select mathuni_tests.submit(p_course, p_lesson, p_answers); $$;

revoke execute on all functions in schema mathuni_tests from public, anon, authenticated;
revoke execute on function public.submit_lesson_test(text, integer, integer[]) from public, anon, authenticated;
grant execute on function mathuni_tests.submit(text, integer, integer[]),
  public.submit_lesson_test(text, integer, integer[]) to authenticated;

commit;
