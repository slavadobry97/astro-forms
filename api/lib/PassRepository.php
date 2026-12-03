<?php
declare(strict_types=1);

final class PassRepository
{
    public function __construct(
        private readonly PDO $pdo,
        private readonly array $cfg
    ) {}

    /**
     * @return array{login:?string,groupName:string,verified:bool,matchedFullName:?string}
     */
    private function matchStudentRegistry(
        string $fullName,
        int $course,
        string $program,
        string $studyForm
    ): array {
        $normFull = Validator::normalizeForMatch($fullName);
        $normSn = Validator::extractSurnameName($normFull);

        $stmt = $this->pdo->prepare(
            'SELECT login, full_name, norm_full_name, norm_surname_name, group_name, course, program, study_form
             FROM students_registry
             WHERE is_active = 1 AND (norm_full_name = :nfull OR norm_surname_name = :nsn)
             LIMIT 25'
        );
        $stmt->execute([':nfull' => $normFull, ':nsn' => $normSn]);
        $rows = $stmt->fetchAll();

        if (!$rows) {
            return ['login' => null, 'groupName' => '', 'verified' => false, 'matchedFullName' => null];
        }

        // Score candidates: exact full name + matching course + program + study_form wins
        $best = null;
        $bestScore = -1;
        foreach ($rows as $row) {
            $score = 0;
            if ($row['norm_full_name'] === $normFull) {
                $score += 10;
            } elseif ($row['norm_surname_name'] === $normSn) {
                // Only match surname+name if user omitted patronymic (2 words) or DB has 2 words
                $inputWords = count(explode(' ', $normFull));
                $dbWords = count(explode(' ', (string) $row['norm_full_name']));
                if ($inputWords === 2 || $dbWords === 2) {
                    $score += 5;
                } else {
                    continue;
                }
            }
            if ($row['course'] !== null && (int) $row['course'] === $course) {
                $score += 4;
            }
            if ($row['program'] !== null && $row['program'] === $program) {
                $score += 3;
            }
            if ($row['study_form'] !== null && $row['study_form'] === $studyForm) {
                $score += 2;
            }

            if ($score > $bestScore) {
                $bestScore = $score;
                $best = $row;
            }
        }

        if ($best === null || $bestScore < 5) {
            return ['login' => null, 'groupName' => '', 'verified' => false, 'matchedFullName' => null];
        }

        return [
            'login' => (string) $best['login'],
            'groupName' => (string) ($best['group_name'] ?? ''),
            'verified' => true,
            'matchedFullName' => (string) $best['full_name'],
        ];
    }

    /**
     * @return array{pass:array<string,mixed>,deduplicated:bool,created:bool}
     */
    public function createOrGetPass(array $data, string $ipHash): array
    {
        $nowDt = new DateTimeImmutable('now', new DateTimeZone((string) ($this->cfg['TIMEZONE'] ?? 'Europe/Minsk')));
        $validDate = $nowDt->format('Y-m-d');
        $year = (int) $nowDt->format('Y');
        $issuedAt = $nowDt->format('Y-m-d H:i:s');
        $expiryHour = (int) ($this->cfg['PASS_EXPIRY_HOUR'] ?? 21);
        $expiresAt = $nowDt->setTime($expiryHour, 0, 0)->format('Y-m-d H:i:s');

        // 1. Idempotency check by clientRequestId
        $existingByReq = $this->findByClientReqId($data['clientRequestId']);
        if ($existingByReq !== null) {
            return ['pass' => $this->formatPassRow($existingByReq), 'deduplicated' => true, 'created' => false];
        }

        // 2. Registry lookup (by FIO + course/program/studyForm)
        $reg = $this->matchStudentRegistry(
            $data['fullName'],
            (int) $data['course'],
            $data['program'],
            $data['studyForm']
        );

        if (!$reg['verified'] && !empty($this->cfg['STRICT_REGISTRY_MODE'])) {
            throw new DomainException('ERR_STUDENT_NOT_IN_REGISTRY');
        }

        $normName = Validator::normalizeForMatch($data['fullName']);
        $dedupSource = $reg['verified'] && $reg['login'] !== null
            ? "{$validDate}|login:{$reg['login']}"
            : "{$validDate}|{$normName}|{$data['course']}|{$data['program']}";
        $dedupKey = hash('sha256', $dedupSource);

        // 3. Same-day student deduplication
        $stmtDup = $this->pdo->prepare(
            'SELECT * FROM passes WHERE dedup_key = :dk AND valid_date = :vd ORDER BY issued_at DESC LIMIT 1'
        );
        $stmtDup->execute([':dk' => $dedupKey, ':vd' => $validDate]);
        $dupRow = $stmtDup->fetch();
        if ($dupRow) {
            if ($dupRow['status'] === 'revoked') {
                throw new DomainException('ERR_PASS_REVOKED');
            }
            return ['pass' => $this->formatPassRow($dupRow), 'deduplicated' => true, 'created' => false];
        }

        // 4. Atomic yearly sequence number (2026-00001)
        $this->pdo->beginTransaction();
        try {
            $this->pdo->prepare(
                'INSERT IGNORE INTO yearly_counters (counter_year, last_seq) VALUES (:yr, 0)'
            )->execute([':yr' => $year]);

            $seqStmt = $this->pdo->prepare(
                'SELECT last_seq FROM yearly_counters WHERE counter_year = :yr FOR UPDATE'
            );
            $seqStmt->execute([':yr' => $year]);
            $lastSeq = (int) $seqStmt->fetchColumn();
            $seq = $lastSeq + 1;

            $this->pdo->prepare(
                'UPDATE yearly_counters SET last_seq = :seq WHERE counter_year = :yr'
            )->execute([':seq' => $seq, ':yr' => $year]);

            $id = sprintf('%04d-%05d', $year, $seq);
            $secret = (string) $this->cfg['HMAC_SECRET'];
            $verifyCode = Crypto::makeVerifyCode($id, $issuedAt, $secret);
            $hmacSig = Crypto::signPass($id, $validDate, $dedupKey, $verifyCode, $issuedAt, $secret);

            $initialStatus = ($data['reason'] === 'forgot' && !empty($this->cfg['AUTO_APPROVE_FORGOT']))
                ? 'approved'
                : 'pending';

            $ins = $this->pdo->prepare(
                'INSERT INTO passes (
                    id, seq_number, pass_year, client_req_id, dedup_key, student_login, registry_verified,
                    full_name, group_name, course, program, study_form, phone, email,
                    reason, reason_other, valid_date, issued_at, expires_at,
                    verify_code, hmac_sig, consent_version, consent_at, status, notify_status, ip_hash
                ) VALUES (
                    :id, :seq, :yr, :creq, :dk, :slogin, :rver,
                    :fname, :gname, :course, :prog, :sform, :phone, :email,
                    :reason, :rother, :vdate, :iat, :eat,
                    :vcode, :hsig, :cver, :cat, :status, :nstatus, :iph
                )'
            );
            $ins->execute([
                ':id' => $id,
                ':seq' => $seq,
                ':yr' => $year,
                ':creq' => $data['clientRequestId'],
                ':dk' => $dedupKey,
                ':slogin' => $reg['login'],
                ':rver' => $reg['verified'] ? 1 : 0,
                ':fname' => $data['fullName'],
                ':gname' => $reg['groupName'],
                ':course' => (int) $data['course'],
                ':prog' => $data['program'],
                ':sform' => $data['studyForm'],
                ':phone' => $data['phone'],
                ':email' => $data['email'],
                ':reason' => $data['reason'],
                ':rother' => $data['reasonOther'],
                ':vdate' => $validDate,
                ':iat' => $issuedAt,
                ':eat' => $expiresAt,
                ':vcode' => $verifyCode,
                ':hsig' => $hmacSig,
                ':cver' => $data['consentVersion'],
                ':cat' => $issuedAt,
                ':status' => $initialStatus,
                ':nstatus' => !empty($this->cfg['TELEGRAM_ENABLED']) ? 'pending' : 'disabled',
                ':iph' => $ipHash,
            ]);

            $this->pdo->commit();
        } catch (Throwable $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $e;
        }

        $row = $this->findById($id);
        return ['pass' => $this->formatPassRow($row ?? []), 'deduplicated' => false, 'created' => true];
    }

    public function findByClientReqId(string $clientReqId): ?array
    {
        $stmt = $this->pdo->prepare('SELECT * FROM passes WHERE client_req_id = :id LIMIT 1');
        $stmt->execute([':id' => $clientReqId]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public function findById(string $id): ?array
    {
        $stmt = $this->pdo->prepare('SELECT * FROM passes WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public function findTodayByVerifyCode(string $code, string $validDate): ?array
    {
        $stmt = $this->pdo->prepare(
            'SELECT * FROM passes WHERE valid_date = :vd AND verify_code = :vc ORDER BY issued_at DESC LIMIT 1'
        );
        $stmt->execute([':vd' => $validDate, ':vc' => strtoupper(trim($code))]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public function incrementScanCount(string $id): void
    {
        $this->pdo->prepare('UPDATE passes SET scan_count = scan_count + 1 WHERE id = :id')->execute([':id' => $id]);
    }

    public function updateNotifyStatus(string $id, string $status): void
    {
        $this->pdo->prepare('UPDATE passes SET notify_status = :ns WHERE id = :id')
            ->execute([':ns' => $status, ':id' => $id]);
    }

    public function updateStatus(string $id, string $newStatus, ?string $note = null, bool $markEntered = false): ?array
    {
        $sets = ['status = :st'];
        $params = [':st' => $newStatus, ':id' => $id];

        if ($note !== null) {
            $sets[] = 'admin_note = :note';
            $params[':note'] = mb_substr(Validator::collapseSpaces($note), 0, 255, 'UTF-8');
        }
        if ($markEntered) {
            $sets[] = 'entered_at = COALESCE(entered_at, NOW())';
        }
        if ($newStatus === 'revoked') {
            $sets[] = 'revoked_at = COALESCE(revoked_at, NOW())';
        } elseif ($newStatus !== 'revoked') {
            $sets[] = 'revoked_at = NULL';
        }

        $sql = 'UPDATE passes SET ' . implode(', ', $sets) . ' WHERE id = :id';
        $this->pdo->prepare($sql)->execute($params);
        $row = $this->findById($id);
        return $row ? $this->formatPassRow($row, true) : null;
    }

    public function countPhoneOrEmailToday(string $phone, string $email, string $validDate): int
    {
        $stmt = $this->pdo->prepare(
            'SELECT COUNT(*) FROM passes WHERE valid_date = :vd AND (phone = :ph OR email = :em)'
        );
        $stmt->execute([':vd' => $validDate, ':ph' => $phone, ':em' => $email]);
        return (int) $stmt->fetchColumn();
    }

    public function formatPassRow(array $row, bool $includeAdminFields = false): array
    {
        $origin = rtrim((string) ($this->cfg['APP_ORIGIN'] ?? 'https://pass.rgsu.by'), '/');
        $tz = new DateTimeZone((string) ($this->cfg['TIMEZONE'] ?? 'Europe/Minsk'));
        $issuedIso = (new DateTimeImmutable((string) $row['issued_at'], $tz))->format(DateTimeInterface::ATOM);
        $expiresIso = (new DateTimeImmutable((string) $row['expires_at'], $tz))->format(DateTimeInterface::ATOM);

        $reason = (string) $row['reason'];
        $out = [
            'id' => (string) $row['id'],
            'seqNumber' => (int) $row['seq_number'],
            'fullName' => (string) $row['full_name'],
            'groupName' => (string) ($row['group_name'] ?? ''),
            'course' => (int) $row['course'],
            'program' => (string) $row['program'],
            'studyForm' => (string) $row['study_form'],
            'reason' => $reason,
            'reasonLabel' => Validator::REASONS[$reason] ?? $reason,
            'reasonOther' => (string) ($row['reason_other'] ?? ''),
            'validDate' => (string) $row['valid_date'],
            'issuedAt' => $issuedIso,
            'expiresAt' => $expiresIso,
            'status' => (string) $row['status'],
            'registryVerified' => (bool) $row['registry_verified'],
            'verifyCode' => (string) $row['verify_code'],
            'sig' => (string) $row['hmac_sig'],
            'verifyUrl' => sprintf(
                '%s/verify?id=%s&sig=%s',
                $origin,
                rawurlencode((string) $row['id']),
                rawurlencode((string) $row['hmac_sig'])
            ),
            'enteredAt' => $row['entered_at'] ? (new DateTimeImmutable((string) $row['entered_at'], $tz))->format(DateTimeInterface::ATOM) : null,
            'scanCount' => (int) ($row['scan_count'] ?? 0),
        ];

        if ($includeAdminFields) {
            $out['studentLogin'] = $row['student_login'];
            $out['phone'] = (string) $row['phone'];
            $out['email'] = (string) $row['email'];
            $out['adminNote'] = (string) ($row['admin_note'] ?? '');
            $out['revokedAt'] = $row['revoked_at'] ? (new DateTimeImmutable((string) $row['revoked_at'], $tz))->format(DateTimeInterface::ATOM) : null;
        }
        return $out;
    }

    /**
     * @return array{where:string,params:array<string,mixed>}
     */
    private function buildFilterWhere(array $filters): array
    {
        $clauses = ['1=1'];
        $params = [];

        if (!empty($filters['from'])) {
            $clauses[] = 'valid_date >= :from_date';
            $params[':from_date'] = $filters['from'];
        }
        if (!empty($filters['to'])) {
            $clauses[] = 'valid_date <= :to_date';
            $params[':to_date'] = $filters['to'];
        }
        if (!empty($filters['program'])) {
            $clauses[] = 'program = :program';
            $params[':program'] = $filters['program'];
        }
        if (!empty($filters['course'])) {
            $clauses[] = 'course = :course';
            $params[':course'] = (int) $filters['course'];
        }
        if (!empty($filters['studyForm'])) {
            $clauses[] = 'study_form = :sform';
            $params[':sform'] = $filters['studyForm'];
        }
        if (!empty($filters['reason'])) {
            $clauses[] = 'reason = :reason';
            $params[':reason'] = $filters['reason'];
        }
        if (!empty($filters['status'])) {
            $clauses[] = 'status = :status';
            $params[':status'] = $filters['status'];
        }
        if (!empty($filters['q'])) {
            $clauses[] = '(id LIKE :q OR verify_code LIKE :q OR full_name LIKE :q OR student_login LIKE :q OR group_name LIKE :q OR phone LIKE :q)';
            $params[':q'] = '%' . $filters['q'] . '%';
        }

        return ['where' => implode(' AND ', $clauses), 'params' => $params];
    }

    public function getStats(string $from, string $to): array
    {
        $params = [':from_date' => $from, ':to_date' => $to];

        $summaryStmt = $this->pdo->prepare(
            "SELECT
                COUNT(*) AS total,
                SUM(status = 'pending') AS pending_cnt,
                SUM(status = 'approved') AS approved_cnt,
                SUM(status = 'issued') AS issued_cnt,
                SUM(status = 'completed') AS completed_cnt,
                SUM(status = 'revoked') AS revoked_cnt,
                SUM(entered_at IS NOT NULL) AS entered_cnt,
                SUM(registry_verified = 1) AS verified_cnt,
                COUNT(DISTINCT COALESCE(student_login, full_name)) AS unique_students
             FROM passes
             WHERE valid_date BETWEEN :from_date AND :to_date"
        );
        $summaryStmt->execute($params);
        $summary = $summaryStmt->fetch() ?: [];

        $byReason = $this->fetchGroupStats('reason', $from, $to);
        $byProgram = $this->fetchGroupStats('program', $from, $to);
        $byCourse = $this->fetchGroupStats('course', $from, $to);
        $byStudyForm = $this->fetchGroupStats('study_form', $from, $to);

        $dailyStmt = $this->pdo->prepare(
            'SELECT valid_date AS date, COUNT(*) AS count
             FROM passes
             WHERE valid_date BETWEEN :from_date AND :to_date
             GROUP BY valid_date
             ORDER BY valid_date ASC'
        );
        $dailyStmt->execute($params);

        $repeatStmt = $this->pdo->prepare(
            "SELECT
                full_name AS fullName,
                MAX(student_login) AS studentLogin,
                MAX(group_name) AS groupName,
                MAX(course) AS course,
                MAX(program) AS program,
                COUNT(*) AS totalRequests,
                SUM(reason = 'forgot') AS forgotCount,
                SUM(reason = 'lost') AS lostCount
             FROM passes
             WHERE valid_date BETWEEN :from_date AND :to_date AND status != 'revoked'
             GROUP BY COALESCE(student_login, full_name), full_name
             HAVING COUNT(*) >= 2
             ORDER BY totalRequests DESC, full_name ASC
             LIMIT 15"
        );
        $repeatStmt->execute($params);

        return [
            'summary' => [
                'total' => (int) ($summary['total'] ?? 0),
                'pending' => (int) ($summary['pending_cnt'] ?? 0),
                'approved' => (int) ($summary['approved_cnt'] ?? 0),
                'issued' => (int) ($summary['issued_cnt'] ?? 0),
                'completed' => (int) ($summary['completed_cnt'] ?? 0),
                'revoked' => (int) ($summary['revoked_cnt'] ?? 0),
                'entered' => (int) ($summary['entered_cnt'] ?? 0),
                'registryVerified' => (int) ($summary['verified_cnt'] ?? 0),
                'uniqueStudents' => (int) ($summary['unique_students'] ?? 0),
            ],
            'byReason' => $byReason,
            'byProgram' => $byProgram,
            'byCourse' => $byCourse,
            'byStudyForm' => $byStudyForm,
            'byDate' => $dailyStmt->fetchAll(),
            'repeatStudents' => $repeatStmt->fetchAll(),
        ];
    }

    private function fetchGroupStats(string $column, string $from, string $to): array
    {
        $allowed = ['reason', 'program', 'course', 'study_form'];
        if (!in_array($column, $allowed, true)) {
            return [];
        }
        $stmt = $this->pdo->prepare(
            "SELECT {$column} AS label, COUNT(*) AS count
             FROM passes
             WHERE valid_date BETWEEN :from_date AND :to_date
             GROUP BY {$column}
             ORDER BY count DESC"
        );
        $stmt->execute([':from_date' => $from, ':to_date' => $to]);
        return $stmt->fetchAll();
    }

    public function listPasses(array $filters, int $page = 1, int $limit = 50): array
    {
        $w = $this->buildFilterWhere($filters);
        $offset = max(0, ($page - 1) * $limit);

        $countStmt = $this->pdo->prepare("SELECT COUNT(*) FROM passes WHERE {$w['where']}");
        $countStmt->execute($w['params']);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT * FROM passes WHERE {$w['where']} ORDER BY issued_at DESC LIMIT :lim OFFSET :off";
        $stmt = $this->pdo->prepare($sql);
        foreach ($w['params'] as $k => $v) {
            $stmt->bindValue($k, $v);
        }
        $stmt->bindValue(':lim', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':off', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $items = [];
        while ($row = $stmt->fetch()) {
            $items[] = $this->formatPassRow($row, true);
        }

        return [
            'items' => $items,
            'total' => $total,
            'page' => $page,
            'limit' => $limit,
        ];
    }

    public function streamCsvExport(array $filters, string $delimiter = ','): void
    {
        $sep = $delimiter === ';' ? ';' : ',';
        $w = $this->buildFilterWhere($filters);
        $stmt = $this->pdo->prepare("SELECT * FROM passes WHERE {$w['where']} ORDER BY issued_at DESC");
        $stmt->execute($w['params']);

        // UTF-8 BOM for clean Cyrillic display in Excel / Google Sheets / LibreOffice
        echo "\xEF\xBB\xBF";
        $headers = [
            'Номер заявки',
            'Код вахты',
            'Дата действия',
            'Время подачи',
            'Статус',
            'Сверка с реестром',
            'Логин студента',
            'ФИО',
            'Группа',
            'Курс',
            'Направление подготовки',
            'Форма обучения',
            'Телефон',
            'Email',
            'Причина',
            'Уточнение причины',
            'Отметка входа',
            'Сканирований QR',
            'Комментарий администратора',
        ];
        echo implode($sep, array_map([Validator::class, 'csvCell'], $headers)) . "\r\n";

        while ($row = $stmt->fetch()) {
            $reason = (string) $row['reason'];
            $line = [
                $row['id'],
                $row['verify_code'],
                $row['valid_date'],
                $row['issued_at'],
                $row['status'],
                $row['registry_verified'] ? 'Да' : 'Нет',
                $row['student_login'] ?? '',
                $row['full_name'],
                $row['group_name'],
                $row['course'],
                $row['program'],
                $row['study_form'],
                $row['phone'],
                $row['email'],
                Validator::REASONS[$reason] ?? $reason,
                $row['reason_other'],
                $row['entered_at'] ?? '',
                $row['scan_count'],
                $row['admin_note'],
            ];
            echo implode($sep, array_map([Validator::class, 'csvCell'], $line)) . "\r\n";
        }
    }

    public function importStudentsCsv(string $csvContent): array
    {
        // Strip UTF-8 BOM if present
        $csvContent = preg_replace('/^\xEF\xBB\xBF/', '', $csvContent) ?? $csvContent;
        $lines = preg_split('/\r\n|\r|\n/', $csvContent) ?: [];

        $delimiter = ',';
        foreach ($lines as $probe) {
            $probe = trim($probe);
            if ($probe !== '') {
                $commaCount = substr_count($probe, ',');
                $semiCount = substr_count($probe, ';');
                $tabCount = substr_count($probe, "\t");
                if ($tabCount > $commaCount && $tabCount > $semiCount) {
                    $delimiter = "\t";
                } elseif ($semiCount > $commaCount) {
                    $delimiter = ';';
                } else {
                    $delimiter = ',';
                }
                break;
            }
        }

        $sql = 'INSERT INTO students_registry
                    (login, full_name, norm_full_name, norm_surname_name, group_name, course, program, study_form, is_active)
                VALUES
                    (:login, :fname, :nfull, :nsn, :gname, :course, :prog, :sform, 1)
                ON DUPLICATE KEY UPDATE
                    full_name = VALUES(full_name),
                    norm_full_name = VALUES(norm_full_name),
                    norm_surname_name = VALUES(norm_surname_name),
                    group_name = VALUES(group_name),
                    course = VALUES(course),
                    program = VALUES(program),
                    study_form = VALUES(study_form),
                    is_active = 1';
        $stmt = $this->pdo->prepare($sql);

        $imported = 0;
        $skipped = 0;
        $this->pdo->beginTransaction();
        try {
            foreach ($lines as $idx => $line) {
                $line = trim($line);
                if ($line === '') {
                    continue;
                }
                $cols = str_getcsv($line, $delimiter);
                if (count($cols) < 2) {
                    $skipped++;
                    continue;
                }
                $login = trim((string) ($cols[0] ?? ''));
                $fullName = Validator::collapseSpaces((string) ($cols[1] ?? ''));
                if ($idx === 0 && in_array(mb_strtolower($login, 'UTF-8'), ['login', 'логин'], true)) {
                    continue; // Skip header row
                }
                if ($login === '' || mb_strlen($fullName, 'UTF-8') < 4) {
                    $skipped++;
                    continue;
                }

                $normFull = Validator::normalizeForMatch($fullName);
                $normSn = Validator::extractSurnameName($normFull);
                $groupName = isset($cols[2]) ? mb_substr(Validator::collapseSpaces((string) $cols[2]), 0, 32, 'UTF-8') : null;
                $courseVal = isset($cols[3]) && is_numeric(trim((string) $cols[3])) ? (int) trim((string) $cols[3]) : null;
                if ($courseVal !== null && ($courseVal < 1 || $courseVal > 5)) {
                    $courseVal = null;
                }
                $program = isset($cols[4]) && trim((string) $cols[4]) !== '' ? trim((string) $cols[4]) : null;
                $studyForm = isset($cols[5]) && trim((string) $cols[5]) !== '' ? trim((string) $cols[5]) : null;

                $stmt->execute([
                    ':login' => mb_substr($login, 0, 64, 'UTF-8'),
                    ':fname' => mb_substr($fullName, 0, 120, 'UTF-8'),
                    ':nfull' => mb_substr($normFull, 0, 120, 'UTF-8'),
                    ':nsn' => mb_substr($normSn, 0, 120, 'UTF-8'),
                    ':gname' => $groupName !== '' ? $groupName : null,
                    ':course' => $courseVal,
                    ':prog' => $program,
                    ':sform' => $studyForm,
                ]);
                $imported++;
            }
            $this->pdo->commit();
        } catch (Throwable $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $e;
        }

        $totalActive = (int) $this->pdo->query('SELECT COUNT(*) FROM students_registry WHERE is_active = 1')->fetchColumn();
        return ['imported' => $imported, 'skipped' => $skipped, 'totalActive' => $totalActive];
    }

    public function getRegistryCount(): int
    {
        return (int) $this->pdo->query('SELECT COUNT(*) FROM students_registry WHERE is_active = 1')->fetchColumn();
    }

    public function purgeOlderThanDays(int $days): int
    {
        if ($days <= 0) {
            return 0;
        }
        $stmt = $this->pdo->prepare('DELETE FROM passes WHERE valid_date < DATE_SUB(CURDATE(), INTERVAL :days DAY)');
        $stmt->bindValue(':days', $days, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->rowCount();
    }
}
