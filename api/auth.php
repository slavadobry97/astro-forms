<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

$pdo = createPdo($CONFIG);
$auth = new Auth($pdo, $CONFIG);
$limiter = new RateLimiter($pdo);

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$action = trim((string) ($_GET['action'] ?? 'me'));

if ($method === 'GET' && $action === 'me') {
    $user = $auth->currentUser();
    jsonResponse(200, [
        'ok' => true,
        'authenticated' => $user !== null,
        'user' => $user,
    ]);
}

if ($method !== 'POST') {
    jsonError(405, 'ERR_METHOD_NOT_ALLOWED', 'Method not allowed.');
}
enforceOriginIfPresent($CONFIG);

if ($action === 'logout') {
    $auth->logout();
    jsonResponse(200, ['ok' => true]);
}

if ($action === 'login') {
    $ipHash = Crypto::hashIpDaily(getClientIp(), date('Y-m-d'), (string) $CONFIG['HMAC_SECRET']);
    if (!$limiter->consume("auth:{$ipHash}", 5, 900, 900)) {
        header('Retry-After: 900');
        jsonError(429, 'ERR_AUTH_RATE_LIMIT', 'Слишком много неудачных попыток входа. Повторите через 15 минут.');
    }

    $body = readJsonBody(4096);
    $username = trim((string) ($body['username'] ?? ''));
    $password = (string) ($body['password'] ?? '');

    if ($username === '' || $password === '') {
        jsonError(422, 'ERR_MISSING_CREDENTIALS', 'Введите логин и пароль.');
    }

    $user = $auth->attemptLogin($username, $password);
    if ($user === null) {
        jsonError(401, 'ERR_INVALID_CREDENTIALS', 'Неверный логин или пароль.');
    }

    jsonResponse(200, [
        'ok' => true,
        'user' => $user,
    ]);
}

jsonError(400, 'ERR_UNKNOWN_ACTION', 'Unknown auth action.');
