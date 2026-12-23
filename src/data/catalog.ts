import { COURSES } from './courses';
import { MATH1_COURSE_ID, MATH1_LECTURE_COUNT } from './math1/constants';
import type { Language } from '../lib/storage';

// The order in which the site presents its courses: elementary mathematics first, then the
// university part with «Математика 1» next to the other sections. Course ids stay as they are:
// saved progress, certificates and course_catalog in Supabase refer to them.

export interface CatalogCourse {
  id: string;
  title: Record<Language, string>;
  desc: Record<Language, string>;
  /** Number of lessons or lectures. */
  total: number;
  lessonTitles: Record<Language, string>[];
}

const MATH1: CatalogCourse = {
  id: MATH1_COURSE_ID,
  title: { ru: 'Математика 1', kz: 'Математика 1', en: 'Mathematics 1' },
  desc: {
    ru: 'Университетский курс: матрицы, векторы, геометрия, пределы, производные',
    kz: 'Университет курсы: матрицалар, векторлар, геометрия, шектер, туындылар',
    en: 'University course: matrices, vectors, geometry, limits, derivatives',
  },
  total: MATH1_LECTURE_COUNT,
  // The lecture list is loaded with the course; its own topic search covers the lectures.
  lessonTitles: [],
};

function find(id: string): CatalogCourse {
  if (id === MATH1_COURSE_ID) return MATH1;
  const course = COURSES.find((c) => c.id === id)!;
  return { id, title: course.title, desc: course.desc, total: course.lessons.length, lessonTitles: course.lessons.map((l) => l.title) };
}

export const CATALOG: { id: 'elementary' | 'higher'; titleKey: string; courses: CatalogCourse[] }[] = [
  { id: 'elementary', titleKey: 'cat_elementary', courses: ['basics', 'algebra'].map(find) },
  { id: 'higher', titleKey: 'cat_higher', courses: [MATH1_COURSE_ID, 'calc', 'linal', 'prob'].map(find) },
];

export const CATALOG_COURSES = CATALOG.flatMap((group) => group.courses);

/** "03": the position of the course in the catalog. */
export function courseNumber(id: string) {
  return String(CATALOG_COURSES.findIndex((c) => c.id === id) + 1).padStart(2, '0');
}
