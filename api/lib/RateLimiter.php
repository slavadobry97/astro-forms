<?php
declare(strict_types=1);

final class RateLimiter
{
    public function __construct(private readonly PDO $pdo) {}

    public function consume(string $bucketKey, int $maxHits, int $windowSeconds, int $blockSeconds = 0): bool
    {
        $now = time();
        $stmt = $this->pdo->prepare('SELECT window_start, hits, blocked_until FROM rate_limits WHERE bucket_key = :k');
        $stmt->execute([':k' => $bucketKey]);
        $row = $stmt->fetch();

        if ($row) {
            if ((int) $row['blocked_until'] > $now) {
                return false;
            }
            if ((int) $row['window_start'] + $windowSeconds <= $now) {
                $upd = $this->pdo->prepare(
                    'UPDATE rate_limits SET window_start = :ws, hits = 1, blocked_until = 0 WHERE bucket_key = :k'
                );
                $upd->execute([':ws' => $now, ':k' => $bucketKey]);
                return true;
            }
            $newHits = (int) $row['hits'] + 1;
            $blockedUntil = ($newHits > $maxHits && $blockSeconds > 0) ? ($now + $blockSeconds) : 0;
            $upd = $this->pdo->prepare(
                'UPDATE rate_limits SET hits = :h, blocked_until = :bu WHERE bucket_key = :k'
            );
            $upd->execute([':h' => $newHits, ':bu' => $blockedUntil, ':k' => $bucketKey]);
            return $newHits <= $maxHits;
        }

        $ins = $this->pdo->prepare(
            'INSERT INTO rate_limits (bucket_key, window_start, hits, blocked_until) VALUES (:k, :ws, 1, 0)
             ON DUPLICATE KEY UPDATE hits = hits + 1'
        );
        $ins->execute([':k' => $bucketKey, ':ws' => $now]);
        return true;
    }

    public function consumeFormTokenOnce(string $jti, int $now): bool
    {
        try {
            $stmt = $this->pdo->prepare('INSERT INTO used_tokens (token_id, expires_at) VALUES (:id, :exp)');
            $stmt->execute([':id' => $jti, ':exp' => $now + 86400]);
            return true;
        } catch (PDOException $e) {
            // Duplicate primary key => token replay
            if ($e->getCode() === '23000') {
                return false;
            }
            throw $e;
        }
    }

    public function cleanupExpired(int $now): void
    {
        $this->pdo->prepare('DELETE FROM used_tokens WHERE expires_at < :now')->execute([':now' => $now]);
        $this->pdo->prepare('DELETE FROM rate_limits WHERE window_start < :cut AND blocked_until < :now')
            ->execute([':cut' => $now - 86400, ':now' => $now]);
    }
}
