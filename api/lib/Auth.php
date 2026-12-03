<?php
declare(strict_types=1);

final class Auth
{
    public const COOKIE_NAME = 'rgsu_pass_sess';
    private const SESSION_TTL = 28800; // 8 hours

    public function __construct(
        private readonly PDO $pdo,
        private readonly array $cfg
    ) {}

    public function attemptLogin(string $username, string $password): ?array
    {
        $stmt = $this->pdo->prepare(
            'SELECT id, username, password_hash, role, display_name, is_active FROM admin_users WHERE username = :u LIMIT 1'
        );
        $stmt->execute([':u' => trim($username)]);
        $user = $stmt->fetch();

        if (!$user || !(bool) $user['is_active']) {
            return null;
        }
        if (!password_verify($password, (string) $user['password_hash'])) {
            return null;
        }

        $now = time();
        $claims = [
            'uid' => (int) $user['id'],
            'username' => (string) $user['username'],
            'role' => (string) $user['role'],
            'displayName' => (string) $user['display_name'],
            'exp' => $now + self::SESSION_TTL,
        ];
        $token = Crypto::signSession($claims, (string) $this->cfg['SESSION_SECRET']);
        $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');

        setcookie(self::COOKIE_NAME, $token, [
            'expires' => $now + self::SESSION_TTL,
            'path' => '/',
            'secure' => $isHttps,
            'httponly' => true,
            'samesite' => 'Strict',
        ]);

        return [
            'username' => $claims['username'],
            'role' => $claims['role'],
            'displayName' => $claims['displayName'],
        ];
    }

    public function currentUser(): ?array
    {
        $cookie = $_COOKIE[self::COOKIE_NAME] ?? '';
        if ($cookie === '') {
            return null;
        }
        $claims = Crypto::verifySession($cookie, (string) $this->cfg['SESSION_SECRET'], time());
        if ($claims === null) {
            return null;
        }
        return [
            'uid' => (int) $claims['uid'],
            'username' => (string) $claims['username'],
            'role' => (string) $claims['role'],
            'displayName' => (string) $claims['displayName'],
        ];
    }

    public function requireRole(array $allowedRoles): array
    {
        $user = $this->currentUser();
        if ($user === null) {
            jsonError(401, 'ERR_UNAUTHORIZED', 'Требуется авторизация.');
        }
        if (!in_array($user['role'], $allowedRoles, true)) {
            jsonError(403, 'ERR_FORBIDDEN', 'Недостаточно прав для этого действия.');
        }
        return $user;
    }

    public function logout(): void
    {
        $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
        setcookie(self::COOKIE_NAME, '', [
            'expires' => time() - 3600,
            'path' => '/',
            'secure' => $isHttps,
            'httponly' => true,
            'samesite' => 'Strict',
        ]);
    }
}
