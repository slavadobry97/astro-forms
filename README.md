# Пропуск РГСУ — Минский филиал (`pass.rgsu.by`)

Веб-приложение и PWA для заказа временного пропуска, проверки QR-кодов на вахте, админ-консоли деканата и сверки студентов по закрытому реестру.

## Стек

- **Frontend:** React 19 + TypeScript + Vite 8 + `@astryxdesign/core` (`v0.7.17`) + `@astryxdesign/theme-neutral` + StyleX + `vite-plugin-pwa`
- **Backend:** PHP 8.1+ (`pdo_mysql`) + MySQL 8.0 / MariaDB 10.4+
- **Figma-прототип:** [pass.rgsu.by (Styleguide, UI Kit, Mobile 375px, Desktop 1440px)](https://www.figma.com/design/1WZ3ru22Jj48j6oSqEqO0x/pass.rgsu.by)

## Быстрый старт на новом компьютере

### 1. Frontend

```bash
npm install
cp .env.example .env
npm run dev
```

Проверка сборки и Astryx перед деплоем:

```bash
npm run typecheck
npm run build
npm run astryx -- doctor --built dist
```

### 2. Backend (PHP + MySQL/MariaDB, например XAMPP)

1. Создайте базу данных `rgsu_pass` и импортируйте схему `database/schema.sql` (через phpMyAdmin или `mysql`).
2. Добавьте учётные записи в таблицу `admin_users` (роль `admin` и `guard`), сгенерировав хэш пароля:
   ```bash
   php -r 'echo password_hash("YOUR_STRONG_PASSWORD", PASSWORD_DEFAULT), PHP_EOL;'
   ```
3. Скопируйте `api/config.example.php` в `api/_protected/config.php` (или уровнем выше `public_html/private/config.php`), укажите параметры БД и сгенерируйте 64-символьные секреты `HMAC_SECRET` и `SESSION_SECRET`:
   ```bash
   php -r 'echo bin2hex(random_bytes(32)), PHP_EOL;'
   ```

## Основные маршруты

- `/` — форма заявки на пропуск (`YYYY-NNNNN`, напр. `2026-00001`) и экран электронного талона с офлайн-QR
- `/verify` и `/guard` — проверка пропуска на вахте по QR-коду или короткому коду
- `/admin` — журнал заявок, статистика, экспорт/импорт CSV (разделитель `,`) и управление закрытым реестром `students_registry`
