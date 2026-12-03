import {
  COURSES,
  PASS_REASONS,
  PROGRAMS,
  STUDY_FORMS,
} from '../../config/university';
import type {PassRequestFormValues} from '../../shared/types/pass';

export type FormFieldErrors = Partial<
  Record<keyof PassRequestFormValues, string>
>;

const NAME_PATTERN = /^[\p{L}\-'\s]{4,100}$/u;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BANNED_NAME_WORDS = new Set([
  'тест',
  'тестов',
  'тестович',
  'test',
  'проверка',
  'админ',
  'admin',
  'qwerty',
  'asdf',
  'йцукен',
]);

export function collapseSpaces(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function validatePassRequest(
  values: PassRequestFormValues,
): FormFieldErrors {
  const errors: FormFieldErrors = {};

  const fullName = collapseSpaces(values.fullName);
  const words = fullName ? fullName.split(' ') : [];
  if (
    fullName.length < 4 ||
    fullName.length > 100 ||
    !NAME_PATTERN.test(fullName) ||
    words.length < 2 ||
    words.length > 5
  ) {
    errors.fullName =
      'Укажите фамилию и имя (и отчество при наличии), минимум 2 слова без цифр.';
  } else {
    for (const word of words) {
      if (word.length < 2) {
        errors.fullName = 'Каждое слово должно содержать минимум 2 буквы.';
        break;
      }
      if (/(.)\1{4,}/u.test(word)) {
        errors.fullName = 'Проверьте правильность написания ФИО.';
        break;
      }
      if (BANNED_NAME_WORDS.has(word.toLowerCase().replace(/ё/g, 'е'))) {
        errors.fullName = 'Укажите реальные фамилию и имя.';
        break;
      }
    }
  }

  if (!COURSES.includes(values.course as (typeof COURSES)[number])) {
    errors.course = 'Выберите курс.';
  }

  if (!PROGRAMS.includes(values.program as (typeof PROGRAMS)[number])) {
    errors.program = 'Выберите направление подготовки.';
  }

  if (!STUDY_FORMS.includes(values.studyForm as (typeof STUDY_FORMS)[number])) {
    errors.studyForm = 'Выберите форму обучения.';
  }

  const digits = values.phone.replace(/\D+/g, '');
  if (digits.length < 7 || digits.length > 15 || /^(\d)\1{6,}$/.test(digits)) {
    errors.phone =
      'Укажите корректный номер телефона (например, +375 29 123-45-67).';
  }

  const email = values.email.trim();
  if (!email || email.length > 120 || !EMAIL_PATTERN.test(email)) {
    errors.email = 'Укажите корректный адрес электронной почты.';
  }

  const validReasons = PASS_REASONS.map(r => r.value);
  if (
    !values.reason ||
    !validReasons.includes(values.reason as (typeof validReasons)[number])
  ) {
    errors.reason = 'Выберите причину оформления заявки.';
  }

  if (values.reason === 'other' && collapseSpaces(values.reasonOther).length < 3) {
    errors.reasonOther = 'Укажите причину в поле уточнения (минимум 3 символа).';
  }

  if (!values.consentAccepted) {
    errors.consentAccepted =
      'Необходимо согласие на обработку персональных данных.';
  }

  return errors;
}
