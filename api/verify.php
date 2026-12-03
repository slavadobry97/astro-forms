<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    jsonError(405, 'ERR_METHOD_NOT_ALLOWED', 'Only GET is supported.');
}

$id = trim((string) ($_GET['id'] ?? ''));
$sig = trim((string) ($_GET['sig'] ?? ''));
$code = trim((string) ($_GET['code'] ?? ''));

$pdo = createPdo($CONFIG);
$repo = new PassRepository($pdo, $CONFIG);
$auth = new Auth($pdo, $CONFIG);
$guardUser = $auth->currentUser();

$today = date('Y-m-d');
$row = null;
$lookupByCode = false;

if ($id !== '' && $sig !== '') {
    $row = $repo->findById($id);
    if ($row === null) {
        jsonResponse(404, [
            'ok' => false,
            'valid' => false,
            'status' => 'not_found',
            'error' => 'Заявка с таким номером не найдена.',
        ]);
    }
    $expectedSig = Crypto::signPass(
        (string) $row['id'],
        (string) $row['valid_date'],
        (string) $row['dedup_key'],
        (string) $row['verify_code'],
        (string) $row['issued_at'],
        (string) $CONFIG['HMAC_SECRET']
    );
    if (!hash_equals($expectedSig, $sig) || !hash_equals((string) $row['hmac_sig'], $sig)) {
        jsonResponse(403, [
            'ok' => false,
            'valid' => false,
            'status' => 'invalid_signature',
            'error' => 'Подпись QR-кода недействительна.',
        ]);
    }
} elseif ($code !== '') {
    $lookupByCode = true;
    $row = $repo->findTodayByVerifyCode($code, $today);
    if ($row === null) {
        jsonResponse(404, [
            'ok' => false,
            'valid' => false,
            'status' => 'not_found',
            'error' => 'Заявка на сегодня с таким кодом не найдена.',
        ]);
    }
} else {
    jsonError(400, 'ERR_MISSING_PARAMS', 'Укажите параметры id и sig, либо код сверки.');
}

$repo->incrementScanCount((string) $row['id']);
$row = $repo->findById((string) $row['id']) ?? $row;

$nowTs = time();
$expiresTs = strtotime((string) $row['expires_at']) ?: 0;
$dbStatus = (string) $row['status'];

$isExpired = ((string) $row['valid_date'] !== $today) || ($nowTs > $expiresTs);
$isRevoked = $dbStatus === 'revoked';
$valid = !$isExpired && !$isRevoked;

$effectiveStatus = $isRevoked
    ? 'revoked'
    : ($isExpired ? 'expired' : $dbStatus);

$formatted = $repo->formatPassRow($row, $guardUser !== null);
if ($lookupByCode && $guardUser === null) {
    // Mask full name for unauthenticated code-only lookups to prevent PII enumeration
    $parts = explode(' ', (string) $formatted['fullName']);
    $masked = $parts[0] ?? '';
    for ($i = 1; $i < count($parts); $i++) {
        $masked .= ' ' . mb_substr($parts[$i], 0, 1, 'UTF-8') . '.';
    }
    $formatted['fullName'] = trim($masked);
}

jsonResponse(200, [
    'ok' => true,
    'valid' => $valid,
    'effectiveStatus' => $effectiveStatus,
    'serverTime' => date(DateTimeInterface::ATOM, $nowTs),
    'canManage' => $guardUser !== null,
    'pass' => $formatted,
]);
