<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('CLI only');
}

require_once __DIR__ . '/bootstrap.php';

$pdo = createPdo($CONFIG);
$limiter = new RateLimiter($pdo);
$repo = new PassRepository($pdo, $CONFIG);

$days = (int) ($CONFIG['RETENTION_DAYS'] ?? 90);
$deletedPasses = $repo->purgeOlderThanDays($days);
$limiter->cleanupExpired(time());

echo sprintf("Purged %d pass records older than %d days.\n", $deletedPasses, $days);
