'use client';

import { supabase } from './supabase';

// «Платформа в цифрах» and course certificates. Everything goes through the RPCs in
// supabase/migrations/*_stats_and_certificates.sql; the certificate table itself is private.

export interface PlatformStats {
  generated_at: string;
  /** First minute of recorded site time; null before anyone visited. */
  since: string | null;
  accounts: number;
  visitors: number;
  /** Accounts and guests who studied in the last 30 days. */
  learners_30: number;
  study_minutes: number;
  site_minutes: number;
  lessons_done: number;
  quiz_attempts: number;
  /** Percent over all attempts; null without attempts. */
  quiz_average: number | null;
  certificates: number;
  /** The last 12 weeks, oldest first; start is the Monday (YYYY-MM-DD) in the viewer's time zone. */
  weeks: { start: string; study: number; total: number }[];
  math1: { minutes: number; learners: number; finished: number; lectures: number[] };
  courses: { course_id: string; lesson_count: number; lessons_done: number; learners: number }[];
}

export interface Certificate {
  code: string;
  course_id: string;
  holder_name: string;
  lesson_count: number;
  course_minutes: number;
  issued_at: string;
  revoked: boolean;
}

export interface MyCertificates {
  username: string | null;
  certificates: Certificate[];
  /** quiz: best result on the course topic, percent; null for courses whose lessons have their own tests. */
  progress: { course_id: string; total: number; done: number; quiz: { best: number | null; passed: boolean } | null }[];
}

export type CertificateError = 'sign-in required' | 'invalid course' | 'invalid name' | 'course not finished' | 'test not passed';

const KNOWN_ERRORS: CertificateError[] = ['sign-in required', 'invalid course', 'invalid name', 'course not finished', 'test not passed'];

export function certificateError(error: unknown): CertificateError | null {
  const message = typeof error === 'object' && error && 'message' in error ? String((error as { message: unknown }).message) : '';
  return KNOWN_ERRORS.find(known => message === known) ?? null;
}

// Cyrillic letters that look like Latin ones in a code typed with a Russian or Kazakh layout.
const LOOKALIKES: Record<string, string> = {
  А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', Р: 'P', С: 'C', Т: 'T', У: 'Y', Х: 'X',
};

export const CERT_CODE_PATTERN = /^[A-HJKMNP-Z2-9]{10}$/;

/** "mu-7k3p9-qxa2c", "МU 7К3Р9 QХА2С" → "7K3P9QXA2C"; anything that is not a code stays as typed (cleaned). */
export function normalizeCertCode(input: string) {
  const clean = input
    .toUpperCase()
    .replace(/[А-ЯЁ]/g, letter => LOOKALIKES[letter] ?? letter)
    .replace(/[^A-Z0-9]/g, '');
  return clean.length === 12 && clean.startsWith('MU') ? clean.slice(2) : clean.slice(0, 12);
}

/** "7K3P9QXA2C" → "MU-7K3P9-QXA2C" */
export function formatCertCode(code: string) {
  return code.length === 10 ? `MU-${code.slice(0, 5)}-${code.slice(5)}` : code;
}

/** Public page that confirms the certificate. */
export function verifyLink(code: string) {
  return `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/#/verify/${formatCertCode(code)}`;
}

async function call<T>(name: string, args?: Record<string, unknown>, signal?: AbortSignal) {
  let request = supabase.rpc(name, args);
  if (signal) request = request.abortSignal(signal);
  const { data, error } = await request;
  if (error) throw error;
  return data as T;
}

function timeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export const getPlatformStats = (signal?: AbortSignal) => call<PlatformStats>('platform_stats', { p_tz: timeZone() }, signal);
export const getMyCertificates = (signal?: AbortSignal) => call<MyCertificates | null>('my_certificates', undefined, signal);
export const issueCertificate = (course: string, name: string) =>
  call<MyCertificates>('issue_certificate', { p_course: course, p_name: name });
export const verifyCertificate = (code: string, signal?: AbortSignal) =>
  call<Certificate | null>('verify_certificate', { p_code: code }, signal);
