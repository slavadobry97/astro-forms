<?php
declare(strict_types=1);

if (defined('RGSU_BOOTSTRAPPED')) {
    return;
}
define('RGSU_BOOTSTRAPPED', true);

require_once __DIR__ . '/lib/Crypto.php';
require_once __DIR__ . '/lib/Validator.php';
require_once __DIR__ . '/lib/RateLimiter.php';
require_once __DIR__ . '/lib/PassRepository.php';
require_once __DIR__ . '/lib/Auth.php';
require_once __DIR__ . '/lib/Notifier.php';

function loadConfig(): array
{
    $candidates = [
        dirname(__DIR__, 2) . '/private/config.php',
        __DIR__ . '/_protected/config.php',
    ];
    foreach ($candidates as $path) {
        if (is_file($path) && is_readable($path)) {
            $cfg = require $path;
            if (is_array($cfg)) {
                return $cfg;
            }
        }
    }
    jsonError(500, 'ERR_CONFIG_MISSING', 'Server configuration is missing.');
}

function getClientIp(): string
{
    $remote = $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1';
    return filter_var($remote, FILTER_VALIDATE_IP) ? $remote : '127.0.0.1';
}

function createPdo(array $cfg): PDO
{
    $dsn = sprintf(
        'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
        $cfg['DB_HOST'],
        (int) ($cfg['DB_PORT'] ?? 3306),
        $cfg['DB_NAME']
    );
    $pdo = new PDO($dsn, $cfg['DB_USER'], $cfg['DB_PASS'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    $pdo->exec("SET time_zone = '+03:00'");
    return $pdo;
}

function jsonResponse(int $status, array $payload): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function jsonError(int $status, string $code, string $message, array $extra = []): never
{
    jsonResponse($status, array_merge([
        'ok' => false,
        'code' => $code,
        'error' => $message,
    ], $extra));
}

function readJsonBody(int $maxBytes = 16384): array
{
    $contentLength = isset($_SERVER['CONTENT_LENGTH']) ? (int) $_SERVER['CONTENT_LENGTH'] : 0;
    if ($contentLength > $maxBytes) {
        jsonError(413, 'ERR_BODY_TOO_LARGE', 'Request payload exceeds size limit.');
    }
    $raw = file_get_contents('php://input', false, null, 0, $maxBytes + 1);
    if ($raw === false || strlen($raw) > $maxBytes) {
        jsonError(413, 'ERR_BODY_TOO_LARGE', 'Request payload exceeds size limit.');
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        jsonError(400, 'ERR_INVALID_JSON', 'Invalid JSON body.');
    }
    return $decoded;
}

function enforceOriginIfPresent(array $cfg): void
{
    $allowedOrigin = rtrim((string) ($cfg['APP_ORIGIN'] ?? ''), '/');
    if ($allowedOrigin === '') {
        return;
    }
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== '' && rtrim($origin, '/') !== $allowedOrigin) {
        // Allow localhost during local dev if host matches localhost
        $host = parse_url($origin, PHP_URL_HOST);
        if (!in_array($host, ['localhost', '127.0.0.1'], true)) {
            jsonError(403, 'ERR_ORIGIN_FORBIDDEN', 'Origin not allowed.');
        }
    }
}

$CONFIG = loadConfig();
date_default_timezone_set((string) ($CONFIG['TIMEZONE'] ?? 'Europe/Minsk'));
