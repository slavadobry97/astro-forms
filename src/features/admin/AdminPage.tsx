import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ComponentProps,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import {useImperativeAlertDialog} from '@astryxdesign/core/AlertDialog';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Code} from '@astryxdesign/core/Code';
import {DateInput} from '@astryxdesign/core/DateInput';
import {Divider} from '@astryxdesign/core/Divider';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {FileInput} from '@astryxdesign/core/FileInput';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {Icon} from '@astryxdesign/core/Icon';
import {Link} from '@astryxdesign/core/Link';
import {List, ListItem} from '@astryxdesign/core/List';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {Table, pixel, proportional} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Timestamp} from '@astryxdesign/core/Timestamp';
import {useToast} from '@astryxdesign/core/Toast';
import {VStack} from '@astryxdesign/core/VStack';
import {navigateTo} from '../../app/routes';
import {
  COURSES,
  PASS_REASONS,
  PROGRAMS,
  STUDY_FORMS,
} from '../../config/university';
import {
  ApiError,
  fetchAdminPasses,
  fetchAdminStats,
  fetchAuthMe,
  getAdminExportUrl,
  importStudentsCsv,
  logoutAdmin,
  updatePassStatus,
} from '../../shared/api/passApi';
import type {
  AdminStats,
  AdminUser,
  IssuedPass,
  PassStatus,
} from '../../shared/types/pass';
import {AdminLoginCard} from './AdminLoginCard';
import {useMaxWidth} from '../../shared/hooks/useViewport';

type IsoDate = NonNullable<ComponentProps<typeof DateInput>['value']>;
type PeriodPreset = 'today' | '7d' | '30d' | 'custom';

const styles = stylex.create({
  shrinkWrap: {
    minWidth: 0,
    width: '100%',
    maxWidth: '100%',
  },
});

function getTodayIso(): IsoDate {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}` as IsoDate;
}

function addDaysIso(daysDelta: number): IsoDate {
  const d = new Date();
  d.setDate(d.getDate() + daysDelta);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}` as IsoDate;
}

const STATUS_LABELS: Record<
  PassStatus,
  {label: string; variant: 'info' | 'success' | 'warning' | 'error' | 'neutral'}
> = {
  pending: {label: 'На согласовании', variant: 'info'},
  approved: {label: 'Подтверждена', variant: 'success'},
  issued: {label: 'Выдан временный', variant: 'success'},
  completed: {label: 'Закрыта', variant: 'neutral'},
  revoked: {label: 'Аннулирована', variant: 'error'},
};

const REASON_LABELS: Record<string, string> = Object.fromEntries(
  PASS_REASONS.map(r => [r.value, r.label]),
);

interface AdminPageProps {
  mode: 'admin' | 'guard';
}

export default function AdminPage({mode}: AdminPageProps) {
  const showToast = useToast();
  const alertDialog = useImperativeAlertDialog();
  const isMobile = useMaxWidth(719);
  const isNarrow = useMaxWidth(459);

  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<AdminUser | null>(null);
  const [activeTab, setActiveTab] = useState<string>('journal');

  const today = getTodayIso();
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('today');
  const [fromDate, setFromDate] = useState<IsoDate>(today);
  const [toDate, setToDate] = useState<IsoDate>(today);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [programFilter, setProgramFilter] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [studyFormFilter, setStudyFormFilter] = useState('');
  const [reasonFilter, setReasonFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [passes, setPasses] = useState<IssuedPass[]>([]);
  const [totalPasses, setTotalPasses] = useState(0);
  const [listLoading, setListLoading] = useState(false);

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [registryCount, setRegistryCount] = useState(0);
  const [statsLoading, setStatsLoading] = useState(false);

  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvText, setCsvText] = useState('');
  const [importingCsv, setImportingCsv] = useState(false);

  const isAdmin = user?.role === 'admin';

  const activeFilterCount = useMemo(
    () =>
      [
        programFilter,
        courseFilter,
        studyFormFilter,
        reasonFilter,
        statusFilter,
      ].filter(Boolean).length,
    [programFilter, courseFilter, studyFormFilter, reasonFilter, statusFilter],
  );

  useEffect(() => {
    let active = true;
    fetchAuthMe()
      .then(res => {
        if (active) {
          setUser(res.authenticated ? res.user : null);
        }
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handlePresetChange = (preset: string) => {
    const p = preset as PeriodPreset;
    setPeriodPreset(p);
    if (p === 'today') {
      setFromDate(today);
      setToDate(today);
    } else if (p === '7d') {
      setFromDate(addDaysIso(-6));
      setToDate(today);
    } else if (p === '30d') {
      setFromDate(addDaysIso(-29));
      setToDate(today);
    }
  };

  const loadPasses = useCallback(async () => {
    if (!user) return;
    setListLoading(true);
    try {
      const res = await fetchAdminPasses({
        from: isAdmin ? fromDate : today,
        to: isAdmin ? toDate : today,
        program: programFilter || undefined,
        course: courseFilter || undefined,
        studyForm: studyFormFilter || undefined,
        reason: reasonFilter || undefined,
        status: statusFilter || undefined,
        q: searchQuery.trim() || undefined,
        limit: 100,
      });
      setPasses(res.items);
      setTotalPasses(res.total);
    } catch (err) {
      showToast({
        body:
          err instanceof ApiError ? err.message : 'Ошибка загрузки журнала.',
        type: 'error',
      });
    } finally {
      setListLoading(false);
    }
  }, [
    user,
    isAdmin,
    fromDate,
    toDate,
    today,
    programFilter,
    courseFilter,
    studyFormFilter,
    reasonFilter,
    statusFilter,
    searchQuery,
    showToast,
  ]);

  const loadStats = useCallback(async () => {
    if (!user || !isAdmin) return;
    setStatsLoading(true);
    try {
      const res = await fetchAdminStats(fromDate, toDate);
      setStats(res.stats);
      setRegistryCount(res.registryCount);
    } catch (err) {
      showToast({
        body:
          err instanceof ApiError ? err.message : 'Ошибка загрузки статистики.',
        type: 'error',
      });
    } finally {
      setStatsLoading(false);
    }
  }, [user, isAdmin, fromDate, toDate, showToast]);

  useEffect(() => {
    if (user) {
      void loadPasses();
    }
  }, [user, loadPasses]);

  useEffect(() => {
    if (user && isAdmin && activeTab === 'stats') {
      void loadStats();
    }
  }, [user, isAdmin, activeTab, loadStats]);

  const handleStatusChange = async (
    pass: IssuedPass,
    status: PassStatus,
    markEntered = false,
  ) => {
    try {
      const res = await updatePassStatus({
        id: pass.id,
        status,
        markEntered,
      });
      setPasses(prev => prev.map(p => (p.id === pass.id ? res.pass : p)));
      showToast({body: `Заявка ${pass.id} обновлена`, type: 'info'});
    } catch (err) {
      showToast({
        body: err instanceof ApiError ? err.message : 'Ошибка обновления',
        type: 'error',
      });
    }
  };

  const handleRevokeConfirm = (pass: IssuedPass) => {
    alertDialog.show({
      title: `Аннулировать заявку ${pass.id}?`,
      description: `Студент ${pass.fullName} не сможет использовать это подтверждение для прохода.`,
      actionLabel: 'Аннулировать',
      cancelLabel: 'Отмена',
      actionVariant: 'destructive',
      onAction: () => {
        void handleStatusChange(pass, 'revoked');
      },
    });
  };

  const handleCsvFileUpload = async (fileOrFiles: File | File[] | null) => {
    const file = Array.isArray(fileOrFiles)
      ? (fileOrFiles[0] ?? null)
      : fileOrFiles;
    setCsvFile(file);
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
  };

  const handleImportStudents = async () => {
    if (!csvText.trim()) {
      showToast({body: 'Вставьте или выберите CSV-файл', type: 'error'});
      return;
    }
    setImportingCsv(true);
    try {
      const res = await importStudentsCsv(csvText);
      setRegistryCount(res.totalActive);
      showToast({
        body: `Импортировано: ${res.imported} (пропущено: ${res.skipped}). Всего активных: ${res.totalActive}.`,
        type: 'info',
      });
    } catch (err) {
      showToast({
        body: err instanceof ApiError ? err.message : 'Ошибка импорта CSV',
        type: 'error',
      });
    } finally {
      setImportingCsv(false);
    }
  };

  const handleLogout = async () => {
    await logoutAdmin();
    setUser(null);
    setStats(null);
    setPasses([]);
  };

  if (authLoading) {
    return (
      <Card padding={5}>
        <HStack gap={3} hAlign="center" vAlign="center">
          <Spinner size="md" />
          <Text type="body">Проверка сессии...</Text>
        </HStack>
      </Card>
    );
  }

  if (!user) {
    return (
      <VStack gap={3} width="100%">
        <AdminLoginCard
          title={
            mode === 'guard'
              ? 'Вход для дежурного вахты'
              : 'Вход в панель администратора'
          }
          onSuccess={loggedInUser => setUser(loggedInUser)}
        />
        <Button
          label="Вернуться к форме студента"
          variant="ghost"
          width="100%"
          onClick={() => navigateTo('/')}
        />
      </VStack>
    );
  }

  const exportUrl = getAdminExportUrl({
    from: fromDate,
    to: toDate,
    program: programFilter || undefined,
    course: courseFilter || undefined,
    studyForm: studyFormFilter || undefined,
    reason: reasonFilter || undefined,
    status: statusFilter || undefined,
    q: searchQuery.trim() || undefined,
  });

  const columns = [
    {
      key: 'id',
      header: 'Заявка',
      width: pixel(120),
      renderCell: (row: IssuedPass) => (
        <VStack gap={0.5}>
          <Text type="label" weight="semibold">
            {row.id}
          </Text>
          <Code>{row.verifyCode}</Code>
        </VStack>
      ),
    },
    {
      key: 'student',
      header: 'Студент',
      width: proportional(2, {minWidth: 220}),
      renderCell: (row: IssuedPass) => (
        <VStack gap={0.5}>
          <Text type="body" weight="medium">
            {row.fullName}
          </Text>
          <Text type="supporting" color="secondary">
            {row.groupName ? `${row.groupName} · ` : ''}
            {row.course} курс · {row.program}
            {row.studentLogin ? ` (${row.studentLogin})` : ''}
          </Text>
          {row.phone || row.email ? (
            <Text type="supporting" color="secondary">
              {[row.phone, row.email].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
        </VStack>
      ),
    },
    {
      key: 'reason',
      header: 'Причина и статус',
      width: proportional(1, {minWidth: 190}),
      renderCell: (row: IssuedPass) => {
        const meta = STATUS_LABELS[row.status] ?? STATUS_LABELS.pending;
        return (
          <VStack gap={1} hAlign="start">
            <Text type="supporting">
              {row.reasonLabel}
              {row.reasonOther ? ` (${row.reasonOther})` : ''}
            </Text>
            <HStack gap={1} wrap="wrap">
              <Badge label={meta.label} variant={meta.variant} />
              <Badge
                label={row.registryVerified ? 'Реестр ✓' : 'Без реестра'}
                variant={row.registryVerified ? 'info' : 'warning'}
              />
              {row.enteredAt ? (
                <Badge label="Прошёл" variant="green" />
              ) : null}
            </HStack>
          </VStack>
        );
      },
    },
    {
      key: 'actions',
      header: 'Действия',
      width: pixel(210),
      renderCell: (row: IssuedPass) => (
        <HStack gap={1} wrap="wrap">
          <Button
            label="Прошёл"
            size="sm"
            variant="secondary"
            isDisabled={row.status === 'revoked' || Boolean(row.enteredAt)}
            onClick={() =>
              void handleStatusChange(
                row,
                row.status === 'pending' ? 'approved' : row.status,
                true,
              )
            }
          />
          {isAdmin && row.status !== 'issued' && row.status !== 'revoked' ? (
            <Button
              label="Выдан"
              size="sm"
              variant="secondary"
              onClick={() => void handleStatusChange(row, 'issued')}
            />
          ) : null}
          {row.status !== 'revoked' ? (
            <Button
              label="Отмена"
              size="sm"
              variant="destructive"
              onClick={() => handleRevokeConfirm(row)}
            />
          ) : null}
        </HStack>
      ),
    },
  ];

  const statsMaxReason = stats
    ? Math.max(1, ...stats.byReason.map(i => Number(i.count)))
    : 1;
  const statsMaxProgram = stats
    ? Math.max(1, ...stats.byProgram.map(i => Number(i.count)))
    : 1;

  return (
    <VStack gap={3} width="100%" xstyle={styles.shrinkWrap}>
      {/* Compact Session Bar */}
      <Card padding={2} width="100%">
        <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
          <HStack gap={1.5} vAlign="center" wrap="wrap">
            <Text type="supporting" weight="semibold">
              {isNarrow ? user.username : user.displayName}
            </Text>
            <Badge
              label={isAdmin ? 'Админ' : 'Вахта'}
              variant={isAdmin ? 'info' : 'neutral'}
            />
          </HStack>
          <HStack gap={1} wrap="wrap">
            <Button
              label="Форма"
              size="sm"
              variant="ghost"
              onClick={() => navigateTo('/')}
            />
            <Button
              label="Выйти"
              size="sm"
              variant="secondary"
              onClick={() => void handleLogout()}
            />
          </HStack>
        </HStack>
      </Card>

      {isAdmin ? (
        <TabList value={activeTab} onChange={setActiveTab} hasDivider>
          <Tab value="journal" label={`Журнал (${totalPasses})`} />
          <Tab value="stats" label="Статистика" />
          <Tab value="registry" label="Студенты" />
        </TabList>
      ) : null}

      {/* Period & Toolbar */}
      {activeTab !== 'registry' && isAdmin ? (
          <VStack gap={3} width="100%">
            <SegmentedControl
              label="Период"
              size="sm"
              layout="fill"
              value={periodPreset}
              onChange={handlePresetChange}>
              <SegmentedControlItem value="today" label="Сегодня" />
              <SegmentedControlItem value="7d" label="7 дн." />
              <SegmentedControlItem value="30d" label="30 дн." />
              <SegmentedControlItem value="custom" label="Даты" />
            </SegmentedControl>

            {periodPreset === 'custom' ? (
              <Grid
                columns={{minWidth: 140, max: 2, repeat: 'fit'}}
                gap={2}
                width="100%">
                <DateInput
                  label="С даты"
                  width="100%"
                  value={fromDate}
                  onChange={v => {
                    if (v) setFromDate(v);
                  }}
                />
                <DateInput
                  label="По дату"
                  width="100%"
                  value={toDate}
                  onChange={v => {
                    if (v) setToDate(v);
                  }}
                />
              </Grid>
            ) : null}

            {activeTab === 'journal' ? (
              <VStack gap={2} width="100%">
                <TextInput
                  label="Поиск по журналу"
                  isLabelHidden
                  startIcon="search"
                  placeholder="Поиск: ФИО, код, группа, телефон..."
                  value={searchQuery}
                  onChange={setSearchQuery}
                  width="100%"
                  hasClear
                />

                <HStack gap={2} wrap="wrap" hAlign="between" vAlign="center">
                  <HStack gap={2} wrap="wrap">
                    <Button
                      label="Фильтры"
                      size="sm"
                      variant={filtersOpen ? 'primary' : 'secondary'}
                      icon={<Icon icon="funnel" size="sm" />}
                      endContent={
                        activeFilterCount > 0 ? (
                          <Badge
                            label={String(activeFilterCount)}
                            variant="info"
                          />
                        ) : undefined
                      }
                      onClick={() => setFiltersOpen(prev => !prev)}
                    />
                    <Button
                      label="Обновить"
                      size="sm"
                      variant="secondary"
                      isLoading={listLoading}
                      onClick={() => void loadPasses()}
                    />
                  </HStack>
                  <Button
                    label="Экспорт CSV"
                    size="sm"
                    variant="primary"
                    icon={<Icon icon="upload" size="sm" />}
                    href={exportUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                </HStack>

                {filtersOpen ? (
                  <Card padding={3} variant="muted" width="100%">
                    <VStack gap={2} width="100%">
                      <Grid
                        columns={{minWidth: 160, max: 3, repeat: 'fit'}}
                        gap={2}
                        width="100%">
                        <Selector
                          label="Направление"
                          width="100%"
                          value={programFilter}
                          onChange={v => setProgramFilter(v ?? '')}
                          options={[
                            {label: 'Все направления', value: ''},
                            ...PROGRAMS.map(p => ({label: p, value: p})),
                          ]}
                        />
                        <Selector
                          label="Курс"
                          width="100%"
                          value={courseFilter}
                          onChange={v => setCourseFilter(v ?? '')}
                          options={[
                            {label: 'Все курсы', value: ''},
                            ...COURSES.map(c => ({
                              label: `${c} курс`,
                              value: c,
                            })),
                          ]}
                        />
                        <Selector
                          label="Форма обучения"
                          width="100%"
                          value={studyFormFilter}
                          onChange={v => setStudyFormFilter(v ?? '')}
                          options={[
                            {label: 'Все формы', value: ''},
                            ...STUDY_FORMS.map(s => ({label: s, value: s})),
                          ]}
                        />
                        <Selector
                          label="Причина"
                          width="100%"
                          value={reasonFilter}
                          onChange={v => setReasonFilter(v ?? '')}
                          options={[
                            {label: 'Все причины', value: ''},
                            ...PASS_REASONS.map(r => ({
                              label: r.label,
                              value: r.value,
                            })),
                          ]}
                        />
                        <Selector
                          label="Статус"
                          width="100%"
                          value={statusFilter}
                          onChange={v => setStatusFilter(v ?? '')}
                          options={[
                            {label: 'Все статусы', value: ''},
                            {label: 'На согласовании', value: 'pending'},
                            {label: 'Подтверждена', value: 'approved'},
                            {label: 'Выдан временный', value: 'issued'},
                            {label: 'Закрыта', value: 'completed'},
                            {label: 'Аннулирована', value: 'revoked'},
                          ]}
                        />
                      </Grid>
                      {activeFilterCount > 0 ? (
                        <HStack hAlign="end">
                          <Button
                            label="Сбросить фильтры"
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setProgramFilter('');
                              setCourseFilter('');
                              setStudyFormFilter('');
                              setReasonFilter('');
                              setStatusFilter('');
                            }}
                          />
                        </HStack>
                      ) : null}
                    </VStack>
                  </Card>
                ) : null}
              </VStack>
            ) : null}
          </VStack>
      ) : null}

      {/* Journal Content */}
      {activeTab === 'journal' ? (
        <VStack gap={3} width="100%">
          {!isAdmin ? (
            <HStack gap={2} wrap="wrap" hAlign="between" vAlign="center">
              <TextInput
                label="Поиск по журналу"
                isLabelHidden
                startIcon="search"
                placeholder="ФИО или код вахты (7F3A-9C)"
                value={searchQuery}
                onChange={setSearchQuery}
                width="100%"
                hasClear
              />
              <Button
                label="Обновить"
                size="sm"
                variant="secondary"
                isLoading={listLoading}
                onClick={() => void loadPasses()}
              />
            </HStack>
          ) : null}

          {passes.length === 0 ? (
            <Card padding={4} width="100%">
              <EmptyState
                title="Заявок за выбранный период нет"
                description="Измените фильтры или диапазон дат."
                isCompact
              />
            </Card>
          ) : isMobile ? (
            /* Mobile-native card feed: zero horizontal scrolling */
            <VStack gap={2} width="100%">
              {passes.map(row => {
                const meta = STATUS_LABELS[row.status] ?? STATUS_LABELS.pending;
                return (
                  <Card key={row.id} padding={3} width="100%">
                    <VStack gap={2} width="100%">
                      <HStack
                        gap={2}
                        hAlign="between"
                        vAlign="center"
                        wrap="wrap">
                        <HStack gap={1.5} vAlign="center">
                          <Text type="label" weight="semibold">
                            № {row.id}
                          </Text>
                          <Code>{row.verifyCode}</Code>
                        </HStack>
                        <Badge label={meta.label} variant={meta.variant} />
                      </HStack>

                      <VStack gap={0.5}>
                        <Heading level={4}>{row.fullName}</Heading>
                        <Text type="supporting" color="secondary">
                          {row.groupName ? `${row.groupName} · ` : ''}
                          {row.course} курс · {row.program} · {row.studyForm}
                        </Text>
                        <Text type="supporting">
                          Причина: {row.reasonLabel}
                          {row.reasonOther ? ` (${row.reasonOther})` : ''}
                        </Text>
                      </VStack>

                      {row.phone || row.email ? (
                        <HStack gap={3} wrap="wrap">
                          {row.phone ? (
                            <Link href={`tel:${row.phone}`} type="supporting">
                              {row.phone}
                            </Link>
                          ) : null}
                          {row.email ? (
                            <Link href={`mailto:${row.email}`} type="supporting">
                              {row.email}
                            </Link>
                          ) : null}
                        </HStack>
                      ) : null}

                      <HStack gap={1.5} wrap="wrap" vAlign="center">
                        <Badge
                          label={
                            row.registryVerified ? 'Реестр ✓' : 'Без реестра'
                          }
                          variant={row.registryVerified ? 'info' : 'warning'}
                        />
                        {row.enteredAt ? (
                          <Badge label="Прошёл" variant="green" />
                        ) : null}
                        <Timestamp
                          value={row.issuedAt}
                          format="time"
                          timezoneID="Europe/Minsk"
                          type="supporting"
                          color="secondary"
                          hasTooltip={false}
                        />
                      </HStack>

                      <Divider />

                      <HStack gap={2} wrap="wrap">
                        <Button
                          label="Прошёл"
                          size="sm"
                          variant="secondary"
                          isDisabled={
                            row.status === 'revoked' || Boolean(row.enteredAt)
                          }
                          onClick={() =>
                            void handleStatusChange(
                              row,
                              row.status === 'pending'
                                ? 'approved'
                                : row.status,
                              true,
                            )
                          }
                        />
                        {isAdmin &&
                        row.status !== 'issued' &&
                        row.status !== 'revoked' ? (
                          <Button
                            label="Выдан пропуск"
                            size="sm"
                            variant="secondary"
                            onClick={() => void handleStatusChange(row, 'issued')}
                          />
                        ) : null}
                        {row.status !== 'revoked' ? (
                          <Button
                            label="Аннулировать"
                            size="sm"
                            variant="destructive"
                            onClick={() => handleRevokeConfirm(row)}
                          />
                        ) : null}
                      </HStack>
                    </VStack>
                  </Card>
                );
              })}
            </VStack>
          ) : (
            /* Desktop Data Table */
            <Card padding={2} width="100%">
              <Table
                data={passes}
                columns={columns}
                idKey="id"
                density="compact"
                dividers="rows"
                hasHover
                isStriped
              />
            </Card>
          )}
        </VStack>
      ) : null}

      {/* Statistics Tab */}
      {activeTab === 'stats' && isAdmin ? (
        <VStack gap={3} width="100%">
          {statsLoading ? (
            <Card padding={5} width="100%">
              <HStack gap={3} hAlign="center">
                <Spinner size="md" />
                <Text type="body">Расчёт статистики...</Text>
              </HStack>
            </Card>
          ) : stats ? (
            <>
              <Grid
                columns={{minWidth: 145, max: 5, repeat: 'fit'}}
                gap={2}
                width="100%">
                <Card padding={3}>
                  <VStack gap={0.5}>
                    <Text type="supporting" color="secondary">
                      Всего заявок
                    </Text>
                    <Heading level={2}>{stats.summary.total}</Heading>
                  </VStack>
                </Card>
                <Card padding={3}>
                  <VStack gap={0.5}>
                    <Text type="supporting" color="secondary">
                      Прошли вахту
                    </Text>
                    <Heading level={2}>{stats.summary.entered}</Heading>
                  </VStack>
                </Card>
                <Card padding={3}>
                  <VStack gap={0.5}>
                    <Text type="supporting" color="secondary">
                      Уникальных
                    </Text>
                    <Heading level={2}>{stats.summary.uniqueStudents}</Heading>
                  </VStack>
                </Card>
                <Card padding={3}>
                  <VStack gap={0.5}>
                    <Text type="supporting" color="secondary">
                      В базе РГСУ
                    </Text>
                    <Heading level={2}>{stats.summary.registryVerified}</Heading>
                  </VStack>
                </Card>
                <Card padding={3}>
                  <VStack gap={0.5}>
                    <Text type="supporting" color="secondary">
                      Аннулировано
                    </Text>
                    <Heading level={2}>{stats.summary.revoked}</Heading>
                  </VStack>
                </Card>
              </Grid>

              <Grid
                columns={{minWidth: 260, max: 2, repeat: 'fit'}}
                gap={3}
                width="100%">
                <Card padding={3}>
                  <VStack gap={3}>
                    <Heading level={3}>По причинам</Heading>
                    {stats.byReason.length === 0 ? (
                      <Text type="supporting" color="secondary">
                        Нет данных за выбранный период
                      </Text>
                    ) : (
                      stats.byReason.map(item => (
                        <VStack key={item.label} gap={1}>
                          <HStack hAlign="between" vAlign="center">
                            <Text type="supporting">
                              {REASON_LABELS[item.label] ?? item.label}
                            </Text>
                            <Text type="supporting" weight="semibold">
                              {item.count}
                            </Text>
                          </HStack>
                          <ProgressBar
                            value={Number(item.count)}
                            max={statsMaxReason}
                            label={REASON_LABELS[item.label] ?? item.label}
                            isLabelHidden
                          />
                        </VStack>
                      ))
                    )}
                  </VStack>
                </Card>

                <Card padding={3}>
                  <VStack gap={3}>
                    <Heading level={3}>По направлениям</Heading>
                    {stats.byProgram.length === 0 ? (
                      <Text type="supporting" color="secondary">
                        Нет данных за выбранный период
                      </Text>
                    ) : (
                      stats.byProgram.map(item => (
                        <VStack key={item.label} gap={1}>
                          <HStack hAlign="between" vAlign="center">
                            <Text type="supporting">{item.label}</Text>
                            <Text type="supporting" weight="semibold">
                              {item.count}
                            </Text>
                          </HStack>
                          <ProgressBar
                            value={Number(item.count)}
                            max={statsMaxProgram}
                            label={item.label}
                            isLabelHidden
                          />
                        </VStack>
                      ))
                    )}
                  </VStack>
                </Card>
              </Grid>

              <Card padding={3} width="100%">
                <VStack gap={2}>
                  <Heading level={3}>Повторные заявки (2+ раз)</Heading>
                  {stats.repeatStudents.length === 0 ? (
                    <Text type="supporting" color="secondary">
                      За выбранный период повторных обращений нет.
                    </Text>
                  ) : (
                    <List density="compact" hasDividers edge="flush">
                      {stats.repeatStudents.map((st, idx) => (
                        <ListItem
                          key={`${st.fullName}-${idx}`}
                          label={st.fullName}
                          description={`${st.groupName ? `${st.groupName} · ` : ''}${st.course} курс · ${st.program}`}
                          endContent={
                            <Badge
                              label={`${st.totalRequests}×`}
                              variant="warning"
                            />
                          }
                        />
                      ))}
                    </List>
                  )}
                </VStack>
              </Card>
            </>
          ) : null}
        </VStack>
      ) : null}

      {/* Student Registry CSV Import Tab */}
      {activeTab === 'registry' && isAdmin ? (
        <Card padding={3} width="100%">
          <VStack gap={3} width="100%" xstyle={styles.shrinkWrap}>
            <Heading level={3}>Импорт реестра студентов (CSV)</Heading>
            <Banner
              status="info"
              title={`Активных студентов в базе: ${registryCount}`}
              description="Формат строк через запятую (автоподдержка «,», «;» и Tab): login, ФИО, группа, курс, направление, форма обучения. Первая строка-заголовок пропускается."
            />
            <FileInput
              label="Выберите CSV-файл со студентами"
              accept=".csv,.txt"
              mode="input"
              width="100%"
              maxSize={2 * 1024 * 1024}
              value={csvFile}
              onChange={files => void handleCsvFileUpload(files)}
            />
            <TextArea
              label="Содержимое CSV для импорта"
              placeholder="ivanov_ii, Иванов Иван Иванович, ЮР-21, 2, Юриспруденция, Очная"
              width="100%"
              rows={7}
              value={csvText}
              onChange={setCsvText}
            />
            <Button
              label="Загрузить в базу студентов"
              variant="primary"
              width="100%"
              isLoading={importingCsv}
              onClick={() => void handleImportStudents()}
            />
          </VStack>
        </Card>
      ) : null}

      {alertDialog.element}
    </VStack>
  );
}
