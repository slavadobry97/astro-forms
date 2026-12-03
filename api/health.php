<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    jsonError(405, 'ERR_METHOD_NOT_ALLOWED', 'Only GET is supported.');
}

try {
    $pdo = createPdo($CONFIG);
    $pdo->query('SELECT 1');
    $now = time();
    $formToken = Crypto::makeFormToken((string) $CONFIG['HMAC_SECRET'], $now);

    jsonResponse(200, [
        'ok' => true,
        'db' => 'mysql',
        'timezone' => (string) ($CONFIG['TIMEZONE'] ?? 'Europe/Minsk'),
        'serverTime' => date(DateTimeInterface::ATOM, $now),
        'formToken' => $formToken,
        'powRequired' => !empty($CONFIG['ANTI_SPAM_STRICT']),
        'powDifficulty' => (int) ($CONFIG['POW_DIFFICULTY_BITS'] ?? 16),
    ]);
} catch (Throwable $e) {
    jsonError(500, 'ERR_DB_UNAVAILABLE', 'Database connection failed.');
}
