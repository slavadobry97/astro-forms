<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonError(405, 'ERR_METHOD_NOT_ALLOWED', 'Only POST is supported.');
}
enforceOriginIfPresent($CONFIG);

$ct = strtolower((string) ($_SERVER['CONTENT_TYPE'] ?? ''));
if (!str_contains($ct, 'application/json')) {
    jsonError(415, 'ERR_UNSUPPORTED_MEDIA_TYPE', 'Content-Type must be application/json.');
}

$input = readJsonBody(16384);

// 1. Honeypot trap
if (trim((string) ($input['website'] ?? '')) !== '') {
    jsonError(400, 'ERR_BOT_DETECTED', 'Некорректные данные формы.');
}

$pdo = createPdo($CONFIG);
$limiter = new RateLimiter($pdo);
$repo = new PassRepository($pdo, $CONFIG);

$now = time();
$today = date('Y-m-d', $now);
$ip = getClientIp();
$ipHash = Crypto::hashIpDaily($ip, $today, (string) $CONFIG['HMAC_SECRET']);

// 2. Campus-aware IP rate limit (generous for shared university Wi-Fi NAT)
if (!$limiter->consume("ip10m:{$ipHash}", 60, 600, 300)) {
    header('Retry-After: 300');
    jsonError(429, 'ERR_RATE_LIMIT', 'Слишком много запросов. Повторите через несколько минут.');
}
if (!$limiter->consume("ipday:{$ipHash}", 350, 86400, 1800)) {
    header('Retry-After: 1800');
    jsonError(429, 'ERR_RATE_LIMIT', 'Превышен дневной лимит запросов.');
}

// 3. Validate payload fields first (for better UX feedback)
$validated = Validator::validateSubmitPayload($input);
if (!empty($validated['errors'])) {
    jsonError(422, 'ERR_VALIDATION', 'Проверьте правильность заполнения полей формы.', [
        'fields' => $validated['errors'],
    ]);
}
$data = $validated['data'];

// 4. Idempotent retry short-circuit before consuming formToken again
$existingRetry = $repo->findByClientReqId($data['clientRequestId']);
if ($existingRetry !== null) {
    jsonResponse(200, [
        'ok' => true,
        'deduplicated' => true,
        'pass' => $repo->formatPassRow($existingRetry),
        'notifyStatus' => (string) $existingRetry['notify_status'],
    ]);
}

// 5. Verify signed formToken + minimum fill time + single-use replay protection
$formToken = trim((string) ($input['formToken'] ?? ''));
$minSeconds = (int) ($CONFIG['MIN_FILL_SECONDS'] ?? 3);
$parsedToken = Crypto::verifyFormToken($formToken, (string) $CONFIG['HMAC_SECRET'], $now, $minSeconds);
if ($parsedToken === null) {
    jsonError(400, 'ERR_FORM_TOKEN', 'Сессия формы устарела или заполнена слишком быстро. Повторите отправку.', [
        'refreshToken' => true,
    ]);
}
if (!$limiter->consumeFormTokenOnce($parsedToken['jti'], $now)) {
    jsonError(400, 'ERR_FORM_TOKEN_REUSED', 'Токен формы уже использован. Обновите форму и попробуйте снова.', [
        'refreshToken' => true,
    ]);
}

// 6. Optional strict SHA-256 Proof-of-Work challenge
if (!empty($CONFIG['ANTI_SPAM_STRICT'])) {
    $powNonce = trim((string) ($input['powNonce'] ?? ''));
    $bits = (int) ($CONFIG['POW_DIFFICULTY_BITS'] ?? 16);
    if (!Crypto::verifyPow($formToken, $powNonce, $bits)) {
        jsonError(400, 'ERR_POW_INVALID', 'Не пройдена проверка защиты от автоматических запросов.');
    }
}

// 7. Per-contact daily abuse cap (prevents cycling random names with one phone/email)
if ($repo->countPhoneOrEmailToday($data['phone'], $data['email'], $today) >= 5) {
    jsonError(429, 'ERR_CONTACT_LIMIT', 'На этот телефон или email сегодня уже оформлено максимальное число заявок.');
}

try {
    $result = $repo->createOrGetPass($data, $ipHash);
} catch (DomainException $e) {
    if ($e->getMessage() === 'ERR_STUDENT_NOT_IN_REGISTRY') {
        jsonError(422, 'ERR_STUDENT_NOT_IN_REGISTRY', 'Студент с таким ФИО, курсом и направлением не найден в базе Филиала.', [
            'fields' => ['fullName' => 'Проверьте ФИО, курс и направление подготовки.'],
        ]);
    }
    if ($e->getMessage() === 'ERR_PASS_REVOKED') {
        jsonError(403, 'ERR_PASS_REVOKED', 'Заявка на сегодня аннулирована администрацией или вахтой.');
    }
    jsonError(400, 'ERR_DOMAIN', 'Не удалось оформить заявку.');
} catch (Throwable $e) {
    jsonError(500, 'ERR_STORAGE_FAILURE', 'Ошибка сохранения заявки. Попробуйте ещё раз.');
}

$pass = $result['pass'];
$notifyStatus = (string) ($pass['notifyStatus'] ?? 'disabled');

if ($result['created'] && !empty($CONFIG['TELEGRAM_ENABLED'])) {
    $notifyStatus = Notifier::sendPassCreated($pass, $CONFIG);
    $repo->updateNotifyStatus((string) $pass['id'], $notifyStatus);
}

// Probabilistic cleanup (~2% of writes)
try {
    if (random_int(1, 50) === 1) {
        $limiter->cleanupExpired($now);
        $repo->purgeOlderThanDays((int) ($CONFIG['RETENTION_DAYS'] ?? 90));
    }
} catch (Throwable) {
    // Non-fatal maintenance
}

jsonResponse($result['created'] ? 201 : 200, [
    'ok' => true,
    'deduplicated' => $result['deduplicated'],
    'pass' => $pass,
    'notifyStatus' => $notifyStatus,
]);
