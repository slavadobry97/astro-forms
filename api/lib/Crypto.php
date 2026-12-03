<?php
declare(strict_types=1);

final class Crypto
{
    private const VERIFY_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

    public static function base64UrlEncode(string $bin): string
    {
        return rtrim(strtr(base64_encode($bin), '+/', '-_'), '=');
    }

    public static function base64UrlDecode(string $str): string|false
    {
        $pad = strlen($str) % 4;
        if ($pad !== 0) {
            $str .= str_repeat('=', 4 - $pad);
        }
        return base64_decode(strtr($str, '-_', '+/'), true);
    }

    public static function signPass(
        string $id,
        string $validDate,
        string $dedupKey,
        string $verifyCode,
        string $issuedAt,
        string $secret
    ): string {
        $canonical = "{$id}|{$validDate}|{$dedupKey}|{$verifyCode}|{$issuedAt}";
        return self::base64UrlEncode(hash_hmac('sha256', $canonical, $secret, true));
    }

    public static function makeVerifyCode(string $id, string $issuedAt, string $secret): string
    {
        $raw = hash_hmac('sha256', $id . '|' . $issuedAt, $secret, true);
        $chars = '';
        $alphabetLen = strlen(self::VERIFY_ALPHABET);
        for ($i = 0; $i < 6; $i++) {
            $chars .= self::VERIFY_ALPHABET[ord($raw[$i]) % $alphabetLen];
        }
        return substr($chars, 0, 4) . '-' . substr($chars, 4, 2);
    }

    public static function hashIpDaily(string $ip, string $date, string $secret): string
    {
        return hash_hmac('sha256', $date . '|' . $ip, $secret);
    }

    public static function makeFormToken(string $secret, int $now): string
    {
        $jti = bin2hex(random_bytes(16));
        $payload = "{$now}.{$jti}";
        $sig = self::base64UrlEncode(hash_hmac('sha256', "form|{$payload}", $secret, true));
        return "{$payload}.{$sig}";
    }

    /**
     * @return array{ts:int,jti:string}|null
     */
    public static function verifyFormToken(string $token, string $secret, int $now, int $minSeconds): ?array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            return null;
        }
        [$tsStr, $jti, $sig] = $parts;
        if (!ctype_digit($tsStr) || !preg_match('/^[a-f0-9]{32}$/', $jti)) {
            return null;
        }
        $ts = (int) $tsStr;
        $expected = self::base64UrlEncode(hash_hmac('sha256', "form|{$ts}.{$jti}", $secret, true));
        if (!hash_equals($expected, $sig)) {
            return null;
        }
        $elapsed = $now - $ts;
        if ($elapsed < $minSeconds || $elapsed > 86400) {
            return null;
        }
        return ['ts' => $ts, 'jti' => $jti];
    }

    public static function verifyPow(string $formToken, string $nonce, int $difficultyBits): bool
    {
        if ($nonce === '' || strlen($nonce) > 32) {
            return false;
        }
        $hash = hash('sha256', $formToken . ':' . $nonce, true);
        $fullBytes = intdiv($difficultyBits, 8);
        $remBits = $difficultyBits % 8;
        for ($i = 0; $i < $fullBytes; $i++) {
            if (ord($hash[$i]) !== 0) {
                return false;
            }
        }
        if ($remBits > 0) {
            $mask = 0xFF << (8 - $remBits) & 0xFF;
            if ((ord($hash[$fullBytes]) & $mask) !== 0) {
                return false;
            }
        }
        return true;
    }

    public static function signSession(array $claims, string $secret): string
    {
        $json = json_encode($claims, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $b64 = self::base64UrlEncode((string) $json);
        $sig = self::base64UrlEncode(hash_hmac('sha256', "sess|{$b64}", $secret, true));
        return "{$b64}.{$sig}";
    }

    public static function verifySession(string $cookie, string $secret, int $now): ?array
    {
        $parts = explode('.', $cookie);
        if (count($parts) !== 2) {
            return null;
        }
        [$b64, $sig] = $parts;
        $expected = self::base64UrlEncode(hash_hmac('sha256', "sess|{$b64}", $secret, true));
        if (!hash_equals($expected, $sig)) {
            return null;
        }
        $raw = self::base64UrlDecode($b64);
        if ($raw === false) {
            return null;
        }
        $data = json_decode($raw, true);
        if (!is_array($data) || ($data['exp'] ?? 0) < $now) {
            return null;
        }
        return $data;
    }
}
