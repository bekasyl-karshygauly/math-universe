'use client';

import { useEffect, useState } from 'react';
import { getMyGroups } from './groups';

/** Index of the first topic that is not finished; `total` when all are. */
export function firstUnfinished(progress: boolean[], total: number) {
  for (let i = 0; i < total; i++) if (!progress[i]) return i;
  return total;
}

/** Topics open in order: finished ones and the first unfinished one can be read. */
export function isTopicOpen(progress: boolean[], index: number) {
  return !!progress[index] || index <= firstUnfinished(progress, index);
}

/**
 * Teachers show any topic in class, so the order does not bind them.
 * Asked once per account, and only when a course is on screen.
 */
export function useIsTeacher(userId: string | undefined, enabled: boolean) {
  const [teacherId, setTeacherId] = useState<string>();
  const [askedId, setAskedId] = useState<string>();
  useEffect(() => {
    if (!userId || !enabled || askedId === userId) return;
    let stale = false;
    getMyGroups().then((groups) => {
      if (stale) return;
      setAskedId(userId);
      if (groups?.teacher) setTeacherId(userId);
    }).catch(() => {
      // Without an answer the learner's rules apply.
    });
    return () => { stale = true; };
  }, [userId, enabled, askedId]);
  return !!userId && teacherId === userId;
}
