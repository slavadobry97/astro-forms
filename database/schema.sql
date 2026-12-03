-- RGSU Minsk Pass Portal (pass.rgsu.by)
-- MySQL 8.0 / MariaDB 10.4+ schema for import via phpMyAdmin

SET NAMES utf8mb4;
SET time_zone = '+03:00';

-- 1. Closed student registry (server-side matching by FIO + course/program; never exposed publicly)
CREATE TABLE IF NOT EXISTS students_registry (
    login             VARCHAR(64) NOT NULL,
    full_name         VARCHAR(120) NOT NULL,
    norm_full_name    VARCHAR(120) NOT NULL,
    norm_surname_name VARCHAR(120) NOT NULL,
    group_name        VARCHAR(32) DEFAULT NULL,
    course            TINYINT UNSIGNED DEFAULT NULL,
    program           VARCHAR(64) DEFAULT NULL,
    study_form        VARCHAR(40) DEFAULT NULL,
    is_active         TINYINT(1) NOT NULL DEFAULT 1,
    updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (login),
    KEY idx_students_norm_full (norm_full_name),
    KEY idx_students_norm_sn (norm_surname_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Pass requests
CREATE TABLE IF NOT EXISTS passes (
    id                VARCHAR(16) NOT NULL,               -- Format: YYYY-NNNNN (e.g. 2026-00001)
    seq_number        INT UNSIGNED NOT NULL,
    pass_year         SMALLINT UNSIGNED NOT NULL,
    client_req_id     CHAR(36) NOT NULL,
    dedup_key         CHAR(64) NOT NULL,
    student_login     VARCHAR(64) DEFAULT NULL,
    registry_verified TINYINT(1) NOT NULL DEFAULT 0,
    full_name         VARCHAR(120) NOT NULL,
    group_name        VARCHAR(32) NOT NULL DEFAULT '',
    course            TINYINT UNSIGNED NOT NULL,
    program           VARCHAR(64) NOT NULL,
    study_form        VARCHAR(40) NOT NULL,
    phone             VARCHAR(32) NOT NULL,
    email             VARCHAR(120) NOT NULL,
    reason            ENUM('lost', 'not_issued', 'forgot', 'broken', 'other') NOT NULL,
    reason_other      VARCHAR(200) NOT NULL DEFAULT '',
    valid_date        DATE NOT NULL,
    issued_at         DATETIME NOT NULL,
    expires_at        DATETIME NOT NULL,
    verify_code       VARCHAR(10) NOT NULL,
    hmac_sig          VARCHAR(64) NOT NULL,
    consent_version   VARCHAR(16) NOT NULL,
    consent_at        DATETIME NOT NULL,
    status            ENUM('pending', 'approved', 'issued', 'completed', 'revoked') NOT NULL DEFAULT 'pending',
    entered_at        DATETIME DEFAULT NULL,
    revoked_at        DATETIME DEFAULT NULL,
    admin_note        VARCHAR(255) NOT NULL DEFAULT '',
    scan_count        INT UNSIGNED NOT NULL DEFAULT 0,
    notify_status     VARCHAR(24) NOT NULL DEFAULT 'disabled',
    ip_hash           CHAR(64) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uniq_passes_client_req (client_req_id),
    KEY idx_passes_year_seq (pass_year, seq_number),
    KEY idx_passes_date (valid_date, issued_at DESC),
    KEY idx_passes_dedup (dedup_key),
    KEY idx_passes_code (valid_date, verify_code),
    KEY idx_passes_login (student_login),
    KEY idx_passes_status (status, valid_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Atomic yearly pass number counter (2026-00001, 2026-00002, ...)
CREATE TABLE IF NOT EXISTS yearly_counters (
    counter_year      SMALLINT UNSIGNED NOT NULL,
    last_seq          INT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (counter_year)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Admin & Guard console accounts
CREATE TABLE IF NOT EXISTS admin_users (
    id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
    username          VARCHAR(64) NOT NULL,
    password_hash     VARCHAR(255) NOT NULL,
    role              ENUM('admin', 'guard') NOT NULL DEFAULT 'guard',
    display_name      VARCHAR(100) NOT NULL,
    is_active         TINYINT(1) NOT NULL DEFAULT 1,
    created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uniq_admin_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Rate limiting buckets
CREATE TABLE IF NOT EXISTS rate_limits (
    bucket_key        VARCHAR(100) NOT NULL,
    window_start      INT UNSIGNED NOT NULL,
    hits              INT UNSIGNED NOT NULL DEFAULT 0,
    blocked_until     INT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (bucket_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Single-use form token replay guard
CREATE TABLE IF NOT EXISTS used_tokens (
    token_id          CHAR(32) NOT NULL,
    expires_at        INT UNSIGNED NOT NULL,
    PRIMARY KEY (token_id),
    KEY idx_used_tokens_exp (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Example: Create initial admin & guard users after generating password hashes with:
-- php -r 'echo password_hash("ChangeMeNow_StrongPass!", PASSWORD_DEFAULT), PHP_EOL;'
--
-- INSERT INTO admin_users (username, password_hash, role, display_name) VALUES
-- ('admin', '$2y$10$REPLACE_WITH_REAL_BCRYPT_HASH', 'admin', 'Администратор РГСУ'),
-- ('vahta', '$2y$10$REPLACE_WITH_REAL_BCRYPT_HASH', 'guard', 'Дежурный вахты');
