import type { Assessment, FocusItem, StudyAdvice, StudyGrade } from './study-plan.types.ts';

export const DAY_MS = 86_400_000;
export const MINUTE_MS = 60_000;
export const PASSING_SCORE = 55;
/** Совпадает с лимитом в инструкции для модели в `study-plan.service.server.ts`. */
export const MAX_ADVICE_STEP_CHARS = 140;
const MAX_FOCUS_ITEMS = 4;

/**
 * Собирает до четырёх дисциплин для плана: ближайшие неотмеченные аттестации,
 * затем балл ниже проходного, иначе — топ по текущим оценкам.
 */
export function studyFocus(
  grades: StudyGrade[],
  assessments: Assessment[],
  now: number
): FocusItem[] {
  const open = assessments
    .filter((item) => !item.marked_ready && Date.parse(item.starts_at) > now)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const bySubject = new Map<string, Omit<FocusItem, 'key'>>();
  for (const item of open) {
    if (!bySubject.has(item.subject_id)) {
      bySubject.set(item.subject_id, {
        subject: item.subject,
        points: item.points,
        assessment: { id: item.id, kind: item.kind, starts_at: item.starts_at }
      });
    }
  }
  for (const grade of grades) {
    if (grade.points < PASSING_SCORE && !bySubject.has(grade.subject_id)) {
      bySubject.set(grade.subject_id, {
        subject: grade.subject,
        points: grade.points,
        assessment: null
      });
    }
  }

  function priority(item: Omit<FocusItem, 'key'>) {
    if (item.assessment && Date.parse(item.assessment.starts_at) - now <= 7 * DAY_MS) return 0;
    if (item.points !== null && item.points < PASSING_SCORE) return 1;
    return 2;
  }

  // The source orders assessments by start and grades by score.
  const focus = [...bySubject.values()].sort((a, b) => priority(a) - priority(b));
  if (focus.length === 0) {
    focus.push(
      ...grades.slice(0, MAX_FOCUS_ITEMS).map((grade) => ({
        subject: grade.subject,
        points: grade.points,
        assessment: null
      }))
    );
  }
  return focus.slice(0, MAX_FOCUS_ITEMS).map((item, index) => ({ ...item, key: index + 1 }));
}

/**
 * Короткий шаг без ИИ: показывается, пока модель недоступна или ответ не прошёл разбор.
 */
export function fallbackAdvice(item: FocusItem): string {
  if (item.points !== null && item.points < PASSING_SCORE) {
    return 'Откройте журнал по дисциплине: выпишите пропущенные работы и один вопрос преподавателю о том, как добрать баллы.';
  }
  if (item.assessment) {
    return 'На 20 минут: список тем к аттестации, три вопроса без конспекта, затем сверка с материалами курса.';
  }
  return '15 минут на одну задачу по последней теме без подсказок; ошибки разберите и запишите, что повторить.';
}

function advicePayload(raw: string) {
  const outside = raw.replace(/<think>[\s\S]*?<\/think>/gi, '');
  const source = outside.includes('[') ? outside : raw;
  const start = source.indexOf('[');
  const end = source.lastIndexOf(']');
  if (start === -1 || end < start) return source.trim();
  return source.slice(start, end + 1);
}

/**
 * Разбирает ответ модели: массив `{ id, step }`, по одному шагу на каждый элемент `focus`.
 * Допускает строковый `id` из цифр и обёртку в блок reasoning; отбрасывает ссылки и HTML.
 */
export function parseStudyAdvice(raw: string, focus: FocusItem[]): StudyAdvice | null {
  let input: unknown;
  try {
    input = JSON.parse(advicePayload(raw));
  } catch {
    return null;
  }
  if (!Array.isArray(input) || input.length !== focus.length) return null;
  const expected = new Set(focus.map((item) => item.key));
  const advice: StudyAdvice = {};
  for (const row of input) {
    const id =
      row && typeof row === 'object' && 'id' in row
        ? typeof row.id === 'number'
          ? row.id
          : typeof row.id === 'string' && /^\d{1,4}$/.test(row.id)
            ? Number(row.id)
            : null
        : null;
    if (
      !row ||
      id === null ||
      !Number.isInteger(id) ||
      !expected.delete(id) ||
      typeof row.step !== 'string'
    ) {
      return null;
    }
    const text = row.step
      .replace(/[«»]/g, '"')
      .replace(/\s*—\s*/g, ': ')
      .trim();
    if (
      text.length < 12 ||
      text.length > MAX_ADVICE_STEP_CHARS ||
      /[\u0000-\u001f\u007f<>]|https?:\/\//i.test(text)
    ) {
      return null;
    }
    advice[id] = text;
  }
  return advice;
}
