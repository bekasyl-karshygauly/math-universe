// Lecture tests finished without an account. They are sent to the server after sign-in,
// which grades them again, so a guest keeps the lectures they passed.

export interface GuestTest {
  id: string;
  lecture: number;
  /** Chosen option per question, as an index in the lecture data. */
  answers: number[];
  passed: boolean;
}

const KEY = 'mu_lecture_tests';
const LIMIT = 60;

export function guestTests(): GuestTest[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(saved)
      ? saved.filter(item => typeof item?.id === 'string' && Number.isInteger(item.lecture) && Array.isArray(item.answers))
      : [];
  } catch {
    return [];
  }
}

function save(tests: GuestTest[]) {
  try {
    if (tests.length) localStorage.setItem(KEY, JSON.stringify(tests));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage is full or blocked: the result still counts until the page is closed.
  }
}

/**
 * Drops the oldest repeats above the limit. The first attempt of a lecture (the teacher sees it) and
 * the first passed one (it finishes the lecture) always stay.
 */
function trim(tests: GuestTest[]) {
  let extra = tests.length - LIMIT;
  const seen = new Set<string>();
  return tests.filter(({ lecture, passed }) => {
    const first = !seen.has(`${lecture}`);
    const firstPassed = passed && !seen.has(`${lecture}:passed`);
    seen.add(`${lecture}`);
    if (passed) seen.add(`${lecture}:passed`);
    if (first || firstPassed || extra <= 0) return true;
    extra--;
    return false;
  });
}

export function rememberGuestTest(lecture: number, answers: number[], passed: boolean) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  save(trim([...guestTests(), { id, lecture, answers, passed }]));
}

/** Removes one test and keeps whatever another tab has added since. */
export function forgetGuestTest(id: string) {
  save(guestTests().filter(test => test.id !== id));
}

export function clearGuestTests() {
  save([]);
}
