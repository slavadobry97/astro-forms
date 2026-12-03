export type PassReason = 'lost' | 'not_issued' | 'forgot' | 'broken' | 'other';

export const COURSES = ['1', '2', '3', '4', '5'] as const;

export const PROGRAMS = [
  'Менеджмент',
  'Психология',
  'Социальная работа',
  'Юриспруденция',
  'Подготовительные курсы',
] as const;

export const STUDY_FORMS = [
  'Очная',
  'Очно-заочная (вечерняя)',
  'Заочная',
] as const;

export interface ReasonOption {
  value: PassReason;
  label: string;
  description: string;
}

export const PASS_REASONS: readonly ReasonOption[] = [
  {
    value: 'forgot',
    label: 'Забыл(а) пропуск',
    description: 'Разовый допуск на сегодня при предъявлении студенческого или паспорта',
  },
  {
    value: 'lost',
    label: 'Пропуск потерян',
    description: 'Оформление временного допуска и заявки на изготовление нового',
  },
  {
    value: 'broken',
    label: 'Пропуск не работает',
    description: 'Карта не считывается на турникете или повреждена',
  },
  {
    value: 'not_issued',
    label: 'Пропуск не был выдан',
    description: 'Первичное оформление пропуска для нового студента или слушателя',
  },
  {
    value: 'other',
    label: 'Другое',
    description: 'Иная причина (потребуется короткое пояснение)',
  },
];

export const CONSENT_VERSION = '2026-01';

export const UNIVERSITY_INFO = {
  shortName: 'РГСУ · Минский филиал',
  formTitle: 'Заявка на изготовление пропуска',
  formSubtitle:
    'Оставьте заявку на пропуск для входа на территорию Филиала. Обязательно укажите контактные данные для обратной связи.',
  noticeTitle: 'Как скоро я получу новый пропуск?',
  noticeText:
    'По факту согласования заявки администрацией филиала студенту выдаётся временный пропуск, подлежащий возврату при получении постоянного именного пропуска. Срок изготовления именного пропуска составляет около 1 месяца. Заявку рекомендуется оформлять заблаговременно: процедура согласования может занять до 1 часа.',
  privacyPolicyUrl: 'https://rgsu.by/politika-konfidenczialnosti/',
  expiryHourLabel: '21:00',
};
