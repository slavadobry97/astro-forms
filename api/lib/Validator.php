<?php
declare(strict_types=1);

final class Validator
{
    public const PROGRAMS = [
        'Менеджмент',
        'Психология',
        'Социальная работа',
        'Юриспруденция',
        'Подготовительные курсы',
    ];

    public const STUDY_FORMS = [
        'Очная',
        'Очно-заочная (вечерняя)',
        'Заочная',
    ];

    public const REASONS = [
        'lost' => 'Пропуск потерян',
        'not_issued' => 'Пропуск не был выдан',
        'forgot' => 'Забыл(а) пропуск',
        'broken' => 'Пропуск не работает',
        'other' => 'Другое',
    ];

    public const STATUSES = [
        'pending',
        'approved',
        'issued',
        'completed',
        'revoked',
    ];

    private const BANNED_NAME_PARTS = [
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
    ];

    public static function collapseSpaces(string $value): string
    {
        $trimmed = trim($value);
        return (string) preg_replace('/\s+/u', ' ', $trimmed);
    }

    public static function normalizeForMatch(string $value): string
    {
        $clean = mb_strtolower(self::collapseSpaces($value), 'UTF-8');
        return str_replace('ё', 'е', $clean);
    }

    public static function extractSurnameName(string $normalizedFullName): string
    {
        $parts = explode(' ', $normalizedFullName);
        if (count($parts) >= 2) {
            return $parts[0] . ' ' . $parts[1];
        }
        return $normalizedFullName;
    }

    public static function sanitizeReasonNote(string $value): string
    {
        $clean = (string) preg_replace('/[\x00-\x1F\x7F]/u', '', $value);
        return mb_substr(self::collapseSpaces($clean), 0, 200, 'UTF-8');
    }

    public static function normalizePhone(string $phone): string
    {
        return self::collapseSpaces($phone);
    }

    public static function phoneDigits(string $phone): string
    {
        return (string) preg_replace('/\D+/', '', $phone);
    }

    /**
     * @return array{data:array<string,mixed>,errors:array<string,string>}
     */
    public static function validateSubmitPayload(array $input): array
    {
        $errors = [];

        $clientRequestId = trim((string) ($input['clientRequestId'] ?? ''));
        if (!preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i', $clientRequestId)) {
            $errors['clientRequestId'] = 'Некорректный идентификатор запроса.';
        }

        $fullName = self::collapseSpaces((string) ($input['fullName'] ?? ''));
        $nameWords = $fullName === '' ? [] : explode(' ', $fullName);
        $nameLower = self::normalizeForMatch($fullName);
        if (
            mb_strlen($fullName, 'UTF-8') < 4 ||
            mb_strlen($fullName, 'UTF-8') > 100 ||
            !preg_match('/^[\p{L}\-\'\s]{4,100}$/u', $fullName) ||
            count($nameWords) < 2 ||
            count($nameWords) > 5
        ) {
            $errors['fullName'] = 'Укажите фамилию и имя (и отчество при наличии), минимум 2 слова без цифр.';
        } else {
            foreach ($nameWords as $word) {
                if (mb_strlen($word, 'UTF-8') < 2) {
                    $errors['fullName'] = 'Каждое слово в ФИО должно содержать минимум 2 буквы.';
                    break;
                }
                if (preg_match('/(.)\1{4,}/u', $word)) {
                    $errors['fullName'] = 'Проверьте правильность написания ФИО.';
                    break;
                }
                if (in_array(self::normalizeForMatch($word), self::BANNED_NAME_PARTS, true)) {
                    $errors['fullName'] = 'Укажите реальные фамилию и имя.';
                    break;
                }
            }
        }
        if (!isset($errors['fullName']) && $nameLower === 'иванов иван иванович') {
            $errors['fullName'] = 'Укажите реальные фамилию и имя студента.';
        }

        $course = (int) ($input['course'] ?? 0);
        if ($course < 1 || $course > 5) {
            $errors['course'] = 'Выберите курс (1–5).';
        }

        $program = trim((string) ($input['program'] ?? ''));
        if (!in_array($program, self::PROGRAMS, true)) {
            $errors['program'] = 'Выберите направление подготовки.';
        }

        $studyForm = trim((string) ($input['studyForm'] ?? ''));
        if (!in_array($studyForm, self::STUDY_FORMS, true)) {
            $errors['studyForm'] = 'Выберите форму обучения.';
        }

        $phone = self::normalizePhone((string) ($input['phone'] ?? ''));
        $digits = self::phoneDigits($phone);
        if (strlen($digits) < 7 || strlen($digits) > 15 || preg_match('/^(\d)\1{6,}$/', $digits)) {
            $errors['phone'] = 'Укажите корректный номер телефона (например, +375 29 123-45-67).';
        }

        $email = mb_strtolower(trim((string) ($input['email'] ?? '')), 'UTF-8');
        if (strlen($email) > 120 || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            $errors['email'] = 'Укажите корректный адрес электронной почты.';
        }

        $reason = trim((string) ($input['reason'] ?? ''));
        if (!array_key_exists($reason, self::REASONS)) {
            $errors['reason'] = 'Выберите причину оформления заявки.';
        }

        $reasonOther = self::sanitizeReasonNote((string) ($input['reasonOther'] ?? ''));
        if ($reason === 'other' && mb_strlen($reasonOther, 'UTF-8') < 3) {
            $errors['reasonOther'] = 'Опишите причину в поле «Другое».';
        }
        if ($reason !== 'other') {
            $reasonOther = '';
        }

        $consentAccepted = ($input['consentAccepted'] ?? false) === true;
        if (!$consentAccepted) {
            $errors['consentAccepted'] = 'Необходимо согласие на обработку персональных данных.';
        }

        $consentVersion = trim((string) ($input['consentVersion'] ?? '2026-01'));
        if ($consentVersion === '' || strlen($consentVersion) > 16) {
            $consentVersion = '2026-01';
        }

        return [
            'errors' => $errors,
            'data' => [
                'clientRequestId' => strtolower($clientRequestId),
                'fullName' => $fullName,
                'course' => $course,
                'program' => $program,
                'studyForm' => $studyForm,
                'phone' => $phone,
                'phoneDigits' => $digits,
                'email' => $email,
                'reason' => $reason,
                'reasonOther' => $reasonOther,
                'consentVersion' => $consentVersion,
            ],
        ];
    }

    public static function csvCell(string|int|float|null $val): string
    {
        $s = (string) ($val ?? '');
        if ($s !== '' && in_array($s[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            $s = "'" . $s;
        }
        return '"' . str_replace('"', '""', $s) . '"';
    }
}
