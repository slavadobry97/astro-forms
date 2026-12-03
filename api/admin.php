<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

$pdo = createPdo($CONFIG);
$auth = new Auth($pdo, $CONFIG);
$repo = new PassRepository($pdo, $CONFIG);

$user = $auth->requireRole(['admin', 'guard']);
$isAdmin = $user['role'] === 'admin';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$action = trim((string) ($_GET['action'] ?? 'list'));

$today = date('Y-m-d');
$from = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) ($_GET['from'] ?? '')) ? (string) $_GET['from'] : $today;
$to = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) ($_GET['to'] ?? '')) ? (string) $_GET['to'] : $today;

// Guard role is restricted to today's operational log
if (!$isAdmin) {
    $from = $today;
    $to = $today;
}

if ($method === 'GET') {
    if ($action === 'stats') {
        if (!$isAdmin) {
            jsonError(403, 'ERR_FORBIDDEN', 'Статистика доступна только администратору.');
        }
        $stats = $repo->getStats($from, $to);
        jsonResponse(200, [
            'ok' => true,
            'from' => $from,
            'to' => $to,
            'registryCount' => $repo->getRegistryCount(),
            'stats' => $stats,
        ]);
    }

    if ($action === 'export') {
        if (!$isAdmin) {
            jsonError(403, 'ERR_FORBIDDEN', 'Экспорт доступен только администратору.');
        }
        $filters = [
            'from' => $from,
            'to' => $to,
            'program' => trim((string) ($_GET['program'] ?? '')),
            'course' => trim((string) ($_GET['course'] ?? '')),
            'studyForm' => trim((string) ($_GET['studyForm'] ?? '')),
            'reason' => trim((string) ($_GET['reason'] ?? '')),
            'status' => trim((string) ($_GET['status'] ?? '')),
            'q' => trim((string) ($_GET['q'] ?? '')),
        ];
        $delimiter = ($_GET['sep'] ?? '') === 'semicolon' ? ';' : ',';
        $filename = sprintf('rgsu-passes-%s-to-%s.csv', $from, $to);
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="' . $filename . '"');
        header('Cache-Control: no-store, no-cache, must-revalidate');
        header('X-Content-Type-Options: nosniff');
        $repo->streamCsvExport($filters, $delimiter);
        exit;
    }

    if ($action === 'list') {
        $page = max(1, (int) ($_GET['page'] ?? 1));
        $limit = min(100, max(10, (int) ($_GET['limit'] ?? 50)));
        $filters = [
            'from' => $from,
            'to' => $to,
            'program' => trim((string) ($_GET['program'] ?? '')),
            'course' => trim((string) ($_GET['course'] ?? '')),
            'studyForm' => trim((string) ($_GET['studyForm'] ?? '')),
            'reason' => trim((string) ($_GET['reason'] ?? '')),
            'status' => trim((string) ($_GET['status'] ?? '')),
            'q' => trim((string) ($_GET['q'] ?? '')),
        ];
        $result = $repo->listPasses($filters, $page, $limit);
        jsonResponse(200, array_merge(['ok' => true, 'from' => $from, 'to' => $to], $result));
    }

    jsonError(400, 'ERR_UNKNOWN_ACTION', 'Unknown GET action.');
}

if ($method === 'POST') {
    enforceOriginIfPresent($CONFIG);
    $body = readJsonBody(2097152); // up to 2 MB for CSV student import
    $postAction = trim((string) ($body['action'] ?? ''));

    if ($postAction === 'update_status') {
        $id = trim((string) ($body['id'] ?? ''));
        $status = trim((string) ($body['status'] ?? ''));
        $note = isset($body['note']) ? (string) $body['note'] : null;
        $markEntered = (bool) ($body['markEntered'] ?? false);

        if ($id === '' || !in_array($status, Validator::STATUSES, true)) {
            jsonError(422, 'ERR_INVALID_STATUS', 'Некорректный статус или номер заявки.');
        }

        $updated = $repo->updateStatus($id, $status, $note, $markEntered);
        if ($updated === null) {
            jsonError(404, 'ERR_NOT_FOUND', 'Заявка не найдена.');
        }
        jsonResponse(200, ['ok' => true, 'pass' => $updated]);
    }

    if ($postAction === 'import_students') {
        if (!$isAdmin) {
            jsonError(403, 'ERR_FORBIDDEN', 'Импорт студентов доступен только администратору.');
        }
        $csv = (string) ($body['csv'] ?? '');
        if (trim($csv) === '') {
            jsonError(422, 'ERR_EMPTY_CSV', 'Вставьте или загрузите непустой CSV-файл.');
        }
        $res = $repo->importStudentsCsv($csv);
        jsonResponse(200, array_merge(['ok' => true], $res));
    }

    jsonError(400, 'ERR_UNKNOWN_ACTION', 'Unknown POST action.');
}

jsonError(405, 'ERR_METHOD_NOT_ALLOWED', 'Method not allowed.');
