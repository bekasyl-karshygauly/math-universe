/** Progress key in AppState.progress and in Supabase course_catalog. */
export const MATH1_COURSE_ID = 'math1';

/** Available lectures. Keep this in sync with MATH1_LECTURES and course_catalog. */
export const MATH1_LECTURE_COUNT = 15;

/** Share of right answers that finishes a lecture; the server applies the same rule (mathuni_tests.is_pass). */
export const MATH1_PASS_PERCENT = 70;

/** Right answers needed to pass a test of `total` questions. */
export const passScore = (total: number) => Math.ceil((total * MATH1_PASS_PERCENT) / 100);
