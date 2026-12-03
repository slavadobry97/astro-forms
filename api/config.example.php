<?php
declare(strict_types=1);

/**
 * Copy this file to:
 *   1) /path/above/public_html/private/config.php  (recommended)
 *   OR
 *   2) api/_protected/config.php                   (protected by .htaccess)
 *
 * Generate secrets with:
 *   php -r 'echo bin2hex(random_bytes(32)), PHP_EOL;'
 */
return [
    'TIMEZONE' => 'Europe/Minsk',
    'APP_ORIGIN' => 'https://pass.rgsu.by',

    // MySQL / MariaDB (visible in phpMyAdmin)
    'DB_HOST' => '127.0.0.1',
    'DB_PORT' => 3306,
    'DB_NAME' => 'rgsu_pass',
    'DB_USER' => 'rgsu_pass_user',
    'DB_PASS' => 'CHANGE_ME_STRONG_DB_PASSWORD',

    // Cryptographic secrets (MUST be 64-char hex strings in production)
    'HMAC_SECRET' => 'REPLACE_WITH_64_HEX_CHARS_HMAC_SECRET',
    'SESSION_SECRET' => 'REPLACE_WITH_64_HEX_CHARS_SESSION_SECRET',

    // Pass business rules
    'PASS_EXPIRY_HOUR' => 21,           // Valid until 21:00 today (Europe/Minsk)
    'AUTO_APPROVE_FORGOT' => true,      // 'forgot' starts as 'approved'; other reasons start as 'pending'
    'STRICT_REGISTRY_MODE' => false,    // true = reject students absent from students_registry; false = flag registry_verified=0
    'RETENTION_DAYS' => 90,             // Auto-purge old pass records older than N days

    // Anti-spam protection
    'MIN_FILL_SECONDS' => 3,
    'ANTI_SPAM_STRICT' => false,        // true = require client SHA-256 Proof-of-Work challenge
    'POW_DIFFICULTY_BITS' => 16,        // ~200-400ms in mobile browsers when ANTI_SPAM_STRICT=true

    // Future Telegram integration (disabled by default)
    'TELEGRAM_ENABLED' => false,
    'TELEGRAM_BOT_TOKEN' => '',
    'TELEGRAM_CHAT_ID' => '',
    'TELEGRAM_MASK_NAME' => false,
];
