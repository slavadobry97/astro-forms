<?php
declare(strict_types=1);

/**
 * Future Telegram notification integration (disabled by default via TELEGRAM_ENABLED=false).
 */
final class Notifier
{
    public static function sendPassCreated(array $pass, array $cfg): string
    {
        if (empty($cfg['TELEGRAM_ENABLED'])) {
            return 'disabled';
        }
        $token = trim((string) ($cfg['TELEGRAM_BOT_TOKEN'] ?? ''));
        $chatId = trim((string) ($cfg['TELEGRAM_CHAT_ID'] ?? ''));
        if ($token === '' || $chatId === '' || !function_exists('curl_init')) {
            return 'unconfigured';
        }

        $displayName = !empty($cfg['TELEGRAM_MASK_NAME'])
            ? self::maskFullName((string) $pass['fullName'])
            : (string) $pass['fullName'];

        $esc = static fn(string $v): string => htmlspecialchars($v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $text = sprintf(
            "<b>Заявка %s</b> · Код: <code>%s</code>\n"
            . "Студент: %s\n"
            . "Курс: %d · %s (%s)\n"
            . "Причина: %s",
            $esc((string) $pass['id']),
            $esc((string) $pass['verifyCode']),
            $esc($displayName),
            (int) $pass['course'],
            $esc((string) $pass['program']),
            $esc((string) $pass['studyForm']),
            $esc((string) $pass['reasonLabel'])
        );

        $body = json_encode([
            'chat_id' => $chatId,
            'text' => $text,
            'parse_mode' => 'HTML',
            'reply_markup' => [
                'inline_keyboard' => [
                    [
                        ['text' => 'Проверить заявку', 'url' => (string) $pass['verifyUrl']],
                    ],
                ],
            ],
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        $ch = curl_init("https://api.telegram.org/bot{$token}/sendMessage");
        if ($ch === false) {
            return 'failed';
        }
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
            CURLOPT_POSTFIELDS => $body,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 1,
            CURLOPT_TIMEOUT => 2,
        ]);
        $res = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        curl_close($ch);

        return ($res !== false && $code >= 200 && $code < 300) ? 'sent' : 'failed';
    }

    private static function maskFullName(string $fullName): string
    {
        $parts = explode(' ', trim($fullName));
        if (count($parts) === 0) {
            return $fullName;
        }
        $out = [$parts[0]];
        for ($i = 1; $i < count($parts); $i++) {
            $out[] = mb_substr($parts[$i], 0, 1, 'UTF-8') . '.';
        }
        return implode(' ', $out);
    }
}
