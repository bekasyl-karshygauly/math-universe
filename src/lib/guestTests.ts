// Lecture tests finished without an account. They are sent to the server after sign-in,
// which grades them again, so a guest keeps the lectures they passed.

export interface GuestTest {
  lecture: number;
  /** Chosen option per question, as an index in the lecture data. */
  answers: number[];
}

const KEY = 'mu_lecture_tests';
const LIMIT = 60;

export function guestTests(): GuestTest[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(saved) ? saved.filter(item => Number.isInteger(item?.lecture) && Array.isArray(item?.answers)) : [];
  } catch {
    return [];
  }
}

export function saveGuestTests(tests: GuestTest[]) {
  try {
    if (tests.length) localStorage.setItem(KEY, JSON.stringify(tests.slice(-LIMIT)));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage is full or blocked: the result still counts until the page is closed.
  }
}

export function rememberGuestTest(lecture: number, answers: number[]) {
  saveGuestTests([...guestTests(), { lecture, answers }]);
}
