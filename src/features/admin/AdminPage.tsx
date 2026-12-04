import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ComponentProps,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import {useImperativeAlertDialog} from '@astryxdesign/core/AlertDialog';
import {AppShell} from '@astryxdesign/core/AppShell';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {Code} from '@astryxdesign/core/Code';
import {DateInput} from '@astryxdesign/core/DateInput';
import {Divider} from '@astryxdesign/core/Divider';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {FileInput} from '@astryxdesign/core/FileInput';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {
  Layout,
  LayoutContent,
  LayoutFooter,
} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {List, ListItem} from '@astryxdesign/core/List';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {
  SideNav,
  SideNavHeading,
  SideNavItem,
  SideNavSection,
} from '@astryxdesign/core/SideNav';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Table, pixel, proportional} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Timestamp} from '@astryxdesign/core/Timestamp';
import {useToast} from '@astryxdesign/core/Toast';
import {VStack} from '@astryxdesign/core/VStack';
import {
  colorVars,
  radiusVars,
  spacingVars,
} from '@astryxdesign/core/theme/tokens.stylex';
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
import {useMaxWidth} from '../../shared/hooks/useViewport';
import type {
  AdminStats,
  AdminUser,
  IssuedPass,
  PassStatus,
} from '../../shared/types/pass';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BarChartIcon,
  ClipboardListIcon,
  DownloadIcon,
  FilterIcon,
  SearchIcon,
  ShieldCheckIcon,
} from '../../shared/ui/AppIcons';
import {BrandLogoMark} from '../../shared/ui/BrandLogoMark';
import {OfflineBanner} from '../../shared/ui/OfflineBanner';
import {AdminLoginCard} from './AdminLoginCard';

type IsoDate = NonNullable<ComponentProps<typeof DateInput>['value']>;
type PeriodPreset = 'today' | '7d' | '30d' | 'custom';
type ConsoleTab = 'journal' | 'analytics' | 'stats' | 'registry';

const styles = stylex.create({
  shrinkWrap: {
    minWidth: 0,
    width: '100%',
    maxWidth: '100%',
  },
  searchGrow: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  stickyFooter: {
    position: 'sticky',
    bottom: spacingVars['--spacing-3'],
    zIndex: 10,
  },
  dockCard: {
    borderRadius: radiusVars['--radius-page'],
  },
  kpiSuccessText: {
    color: colorVars['--color-text-success'],
  },
  kpiWarningText: {
    color: colorVars['--color-text-warning'],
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
  {label: string; variant: 'info' | 'success' | 'warning' | 'error' | 'neutral' | 'green' | 'blue' | 'red'}
> = {
  pending: {label: 'На согласовании', variant: 'warning'},
  approved: {label: 'Подтверждена', variant: 'green'},
  issued: {label: 'Выдан временный', variant: 'blue'},
  completed: {label: 'Закрыта', variant: 'neutral'},
  revoked: {label: 'Аннулирована', variant: 'red'},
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
  const isMobile = useMaxWidth(899);
  const isCompact = useMaxWidth(639);

  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<AdminUser | null>(null);
  const [activeTab, setActiveTab] = useState<ConsoleTab>('journal');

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
    if (user && isAdmin) {
      void loadStats();
    }
  }, [user, isAdmin, loadStats]);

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
      if (isAdmin) {
        void loadStats();
      }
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
    setActiveTab('journal');
  };

  const resetFilters = () => {
    setProgramFilter('');
    setCourseFilter('');
    setStudyFormFilter('');
    setReasonFilter('');
    setStatusFilter('');
  };

  if (authLoading) {
    return (
      <Center padding={6}>
        <Spinner size="lg" />
      </Center>
    );
  }

  if (!user) {
    return (
      <Layout
        height="auto"
        contentWidth={460}
        padding={isCompact ? 3 : 5}
        content={
          <LayoutContent isScrollable={false}>
            <VStack gap={3} hAlign="center" width="100%">
              <OfflineBanner />
              <AdminLoginCard
                title={
                  mode === 'guard'
                    ? 'Вход для дежурного вахты'
                    : 'Консоль деканата и поста охраны pass.rgsu.by'
                }
                onSuccess={loggedInUser => setUser(loggedInUser)}
              />
            </VStack>
          </LayoutContent>
        }
      />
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

  const summaryTotal = stats?.summary.total ?? totalPasses;
  const summaryPending =
    stats?.summary.pending ??
    passes.filter(item => item.status === 'pending').length;
  const summaryEntered =
    stats?.summary.entered ??
    passes.filter(item => Boolean(item.enteredAt)).length;
  const summaryVerified =
    stats?.summary.registryVerified ??
    passes.filter(item => item.registryVerified).length;
  const verifiedPercent =
    summaryTotal > 0 ? Math.round((summaryVerified / summaryTotal) * 100) : 0;

  const totalReasonCount = stats
    ? Math.max(
        1,
        stats.byReason.reduce((sum, item) => sum + Number(item.count), 0),
      )
    : 1;
  const totalProgramCount = stats
    ? Math.max(
        1,
        stats.byProgram.reduce((sum, item) => sum + Number(item.count), 0),
      )
    : 1;

  const columns = [
    {
      key: 'id',
      header: '№ / Код',
      width: pixel(150),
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
      width: proportional(1.8, {minWidth: 210}),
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
      header: 'Причина',
      width: proportional(1.2, {minWidth: 170}),
      renderCell: (row: IssuedPass) => (
        <VStack gap={1} hAlign="start">
          <Text type="supporting">
            {row.reasonLabel}
            {row.reasonOther ? ` (${row.reasonOther})` : ''}
          </Text>
          <Badge
            label={row.registryVerified ? 'Реестр' : 'Без реестра'}
            variant={row.registryVerified ? 'green' : 'warning'}
            icon={
              row.registryVerified ? (
                <Icon icon="check" size="xsm" />
              ) : undefined
            }
          />
        </VStack>
      ),
    },
    {
      key: 'status',
      header: 'Статус',
      width: pixel(165),
      renderCell: (row: IssuedPass) => {
        const meta = STATUS_LABELS[row.status] ?? STATUS_LABELS.pending;
        return (
          <HStack gap={1} wrap="wrap" vAlign="center">
            <Badge label={meta.label} variant={meta.variant} />
            {row.enteredAt ? <Badge label="Прошёл" variant="green" /> : null}
          </HStack>
        );
      },
    },
    {
      key: 'actions',
      header: 'Действие',
      width: pixel(235),
      renderCell: (row: IssuedPass) => (
        <HStack gap={1} wrap="wrap">
          <Button
            label="Прошёл"
            size="sm"
            variant="ghost"
            endContent={<Icon icon={ArrowRightIcon} size="sm" />}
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
              variant="ghost"
              endContent={<Icon icon={ArrowRightIcon} size="sm" />}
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

  const renderFilterGrid = (compactMode: boolean) => (
    <Card padding={3} variant="muted" width="100%">
      <VStack gap={3} width="100%">
        {compactMode && isAdmin ? (
          <VStack gap={2} width="100%">
            <SegmentedControl
              label="Период"
              size="sm"
              layout="fill"
              value={periodPreset}
              onChange={handlePresetChange}>
              <SegmentedControlItem value="today" label="Сегодня" />
              <SegmentedControlItem value="7d" label="7 дней" />
              <SegmentedControlItem value="30d" label="30 дней" />
              <SegmentedControlItem value="custom" label="Свой период" />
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
          </VStack>
        ) : null}

        <Grid
          columns={{minWidth: 160, max: compactMode ? 2 : 5, repeat: 'fit'}}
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

        <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
          {compactMode && isAdmin ? (
            <Button
              label="Экспорт CSV (,)"
              size="sm"
              variant="primary"
              icon={<Icon icon={DownloadIcon} size="sm" />}
              href={exportUrl}
              target="_blank"
              rel="noopener noreferrer"
            />
          ) : null}
          {activeFilterCount > 0 ? (
            <Button
              label="Сбросить фильтры"
              size="sm"
              variant="ghost"
              onClick={resetFilters}
            />
          ) : null}
        </HStack>
      </VStack>
    </Card>
  );

  const renderReasonsCard = () => (
    <Card elevation="low" padding={isMobile ? 4 : 5} width="100%">
      <VStack gap={3} width="100%">
        <Heading level={3}>Распределение по причинам</Heading>
        {!stats || stats.byReason.length === 0 ? (
          <Text type="supporting" color="secondary">
            Нет данных за выбранный период
          </Text>
        ) : (
          <VStack gap={3} width="100%">
            {stats.byReason.map(item => {
              const label = REASON_LABELS[item.label] ?? item.label;
              const pct = Math.round(
                (Number(item.count) / totalReasonCount) * 100,
              );
              return (
                <VStack key={item.label} gap={1} width="100%">
                  <HStack hAlign="between" vAlign="center" gap={2}>
                    <Text type="supporting">{label}</Text>
                    <Text type="supporting" weight="semibold">
                      {pct}% ({item.count})
                    </Text>
                  </HStack>
                  <ProgressBar
                    value={Number(item.count)}
                    max={totalReasonCount}
                    label={label}
                    isLabelHidden
                  />
                </VStack>
              );
            })}
          </VStack>
        )}

        {stats && stats.byProgram.length > 0 ? (
          <>
            <Divider />
            <Heading level={4}>По направлениям</Heading>
            <VStack gap={2} width="100%">
              {stats.byProgram.map(item => {
                const pct = Math.round(
                  (Number(item.count) / totalProgramCount) * 100,
                );
                return (
                  <VStack key={item.label} gap={1} width="100%">
                    <HStack hAlign="between" vAlign="center" gap={2}>
                      <Text type="supporting">{item.label}</Text>
                      <Text type="supporting" weight="semibold">
                        {pct}% ({item.count})
                      </Text>
                    </HStack>
                    <ProgressBar
                      value={Number(item.count)}
                      max={totalProgramCount}
                      label={item.label}
                      isLabelHidden
                    />
                  </VStack>
                );
              })}
            </VStack>
          </>
        ) : null}
      </VStack>
    </Card>
  );

  const renderRepeatStudentsCard = () => (
    <Card elevation="low" padding={isMobile ? 4 : 5} width="100%">
      <VStack gap={3} width="100%">
        <Heading level={3}>Частые повторные обращения (&gt; 2 за 30 дней)</Heading>
        {!stats || stats.repeatStudents.length === 0 ? (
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
                    label={`${st.totalRequests} заявок`}
                    variant="warning"
                  />
                }
              />
            ))}
          </List>
        )}
      </VStack>
    </Card>
  );

  const renderRegistryCard = () => (
    <Card elevation="low" padding={isMobile ? 4 : 5} width="100%">
      <VStack gap={3} width="100%" xstyle={styles.shrinkWrap}>
        <HStack gap={3} hAlign="between" vAlign="center" wrap="wrap">
          <VStack gap={0.5}>
            <Heading level={3}>
              Закрытый реестр студентов (students_registry · {registryCount}{' '}
              записей)
            </Heading>
            <Text type="supporting" color="secondary">
              Используется сервером для сверки ФИО, логина, группы и курса без
              публичного раскрытия
            </Text>
          </VStack>
          <Button
            label="Импорт CSV (,)"
            variant="primary"
            size="md"
            isLoading={importingCsv}
            onClick={() => void handleImportStudents()}
          />
        </HStack>

        <Banner
          status="info"
          title={`Активных студентов в базе: ${registryCount}`}
          description="Разделитель: запятая (,) · автоподдержка ; и Tab. Колонки: login, ФИО, группа, курс, направление, форма обучения. Первая строка-заголовок пропускается."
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
          rows={isMobile ? 5 : 7}
          value={csvText}
          onChange={setCsvText}
        />

        {isMobile ? (
          <Button
            label="Загрузить CSV-реестр"
            variant="primary"
            size="lg"
            width="100%"
            isLoading={importingCsv}
            onClick={() => void handleImportStudents()}
          />
        ) : null}
      </VStack>
    </Card>
  );

  if (isMobile) {
    const mobileTitle =
      activeTab === 'journal'
        ? 'Журнал пропусков'
        : activeTab === 'registry'
          ? 'База студентов'
          : 'Аналитика и база';

    return (
      <>
        <Layout
          height="auto"
          padding={3}
          content={
            <LayoutContent isScrollable={false}>
              <VStack gap={3} width="100%" xstyle={styles.shrinkWrap}>
                <OfflineBanner />

                {/* Mobile Top Header */}
                <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
                  <VStack gap={0.5}>
                    <Text type="supporting" color="secondary">
                      {user.displayName}
                    </Text>
                    <Heading level={2}>{mobileTitle}</Heading>
                  </VStack>
                  <HStack gap={1.5} vAlign="center">
                    {activeTab === 'journal' ? (
                      <Badge label={String(totalPasses)} variant="neutral" />
                    ) : isAdmin ? (
                      <Button
                        label="CSV (,)"
                        size="sm"
                        variant="secondary"
                        href={exportUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      />
                    ) : null}
                    <Button
                      label="Выйти"
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleLogout()}
                    />
                  </HStack>
                </HStack>

                {/* Mobile Journal Feed */}
                {activeTab === 'journal' ? (
                  <VStack gap={3} width="100%">
                    <HStack gap={2} vAlign="center" width="100%">
                      <VStack xstyle={styles.searchGrow}>
                        <TextInput
                          label="Поиск по журналу"
                          isLabelHidden
                          startIcon={<Icon icon={SearchIcon} size="sm" />}
                          placeholder="Поиск по ФИО, № или коду..."
                          value={searchQuery}
                          onChange={setSearchQuery}
                          width="100%"
                          hasClear
                        />
                      </VStack>
                      {isAdmin ? (
                        <IconButton
                          label="Фильтры и период"
                          icon={<Icon icon={FilterIcon} />}
                          variant={
                            filtersOpen || activeFilterCount > 0
                              ? 'primary'
                              : 'secondary'
                          }
                          size="md"
                          onClick={() => setFiltersOpen(prev => !prev)}
                        />
                      ) : null}
                    </HStack>

                    <SegmentedControl
                      label="Быстрый фильтр по статусу"
                      size="sm"
                      layout="fill"
                      value={statusFilter}
                      onChange={setStatusFilter}>
                      <SegmentedControlItem
                        value=""
                        label={`Все (${totalPasses})`}
                      />
                      <SegmentedControlItem value="pending" label="Ожидают" />
                      <SegmentedControlItem value="approved" label="Одобрены" />
                      <SegmentedControlItem value="issued" label="Выданы" />
                    </SegmentedControl>

                    {isAdmin && filtersOpen ? renderFilterGrid(true) : null}

                    {passes.length === 0 ? (
                      <Card elevation="low" padding={4} width="100%">
                        <EmptyState
                          title="Заявок за выбранный период нет"
                          description="Измените фильтры или диапазон дат."
                          isCompact
                        />
                      </Card>
                    ) : (
                      <VStack gap={3} width="100%">
                        {passes.map(row => {
                          const meta =
                            STATUS_LABELS[row.status] ?? STATUS_LABELS.pending;
                          return (
                            <Card
                              key={row.id}
                              elevation="low"
                              padding={4}
                              width="100%">
                              <VStack gap={2} width="100%">
                                <HStack
                                  gap={2}
                                  hAlign="between"
                                  vAlign="center"
                                  wrap="wrap">
                                  <HStack gap={1.5} vAlign="center">
                                    <Text type="label" weight="semibold">
                                      № {row.id} ·
                                    </Text>
                                    <Code>{row.verifyCode}</Code>
                                  </HStack>
                                  <Badge
                                    label={meta.label}
                                    variant={meta.variant}
                                  />
                                </HStack>

                                <VStack gap={0.5}>
                                  <Heading level={4}>{row.fullName}</Heading>
                                  <Text type="supporting" color="secondary">
                                    {row.groupName ? `${row.groupName} · ` : ''}
                                    {row.course} курс · {row.studyForm} ·{' '}
                                    {row.reasonLabel}
                                    {row.reasonOther
                                      ? ` (${row.reasonOther})`
                                      : ''}
                                  </Text>
                                </VStack>

                                {row.phone || row.email ? (
                                  <HStack gap={3} wrap="wrap">
                                    {row.phone ? (
                                      <Link
                                        href={`tel:${row.phone}`}
                                        type="supporting">
                                        {row.phone}
                                      </Link>
                                    ) : null}
                                    {row.email ? (
                                      <Link
                                        href={`mailto:${row.email}`}
                                        type="supporting">
                                        {row.email}
                                      </Link>
                                    ) : null}
                                  </HStack>
                                ) : null}

                                <HStack
                                  gap={2}
                                  hAlign="between"
                                  vAlign="center"
                                  wrap="wrap">
                                  <HStack gap={1.5} vAlign="center" wrap="wrap">
                                    <Timestamp
                                      value={row.issuedAt}
                                      format="time"
                                      timezoneID="Europe/Minsk"
                                      type="supporting"
                                      color="secondary"
                                      hasTooltip={false}
                                    />
                                    <Badge
                                      label={
                                        row.registryVerified
                                          ? 'Реестр'
                                          : 'Без реестра'
                                      }
                                      variant={
                                        row.registryVerified
                                          ? 'green'
                                          : 'warning'
                                      }
                                      icon={
                                        row.registryVerified ? (
                                          <Icon icon="check" size="xsm" />
                                        ) : undefined
                                      }
                                    />
                                    {row.enteredAt ? (
                                      <Badge label="Прошёл" variant="green" />
                                    ) : null}
                                  </HStack>
                                </HStack>

                                <Divider />

                                <HStack gap={1.5} wrap="wrap">
                                  <Button
                                    label="Прошёл"
                                    size="sm"
                                    variant="ghost"
                                    endContent={
                                      <Icon icon={ArrowRightIcon} size="sm" />
                                    }
                                    isDisabled={
                                      row.status === 'revoked' ||
                                      Boolean(row.enteredAt)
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
                                      label="Выдан"
                                      size="sm"
                                      variant="ghost"
                                      endContent={
                                        <Icon icon={ArrowRightIcon} size="sm" />
                                      }
                                      onClick={() =>
                                        void handleStatusChange(row, 'issued')
                                      }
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
                              </VStack>
                            </Card>
                          );
                        })}
                      </VStack>
                    )}
                  </VStack>
                ) : null}

                {/* Mobile Statistics Tab */}
                {(activeTab === 'stats' || activeTab === 'analytics') &&
                isAdmin ? (
                  <VStack gap={3} width="100%">
                    {statsLoading && !stats ? (
                      <Card elevation="low" padding={5} width="100%">
                        <HStack gap={3} hAlign="center">
                          <Spinner size="md" />
                          <Text type="body">Расчёт статистики...</Text>
                        </HStack>
                      </Card>
                    ) : (
                      <>
                        <Grid columns={2} gap={2} width="100%">
                          <Card elevation="low" padding={4}>
                            <VStack gap={0.5}>
                              <Text type="supporting" color="secondary">
                                Заявок за период
                              </Text>
                              <Heading level={2}>{summaryTotal}</Heading>
                              <Text
                                type="supporting"
                                xstyle={styles.kpiSuccessText}>
                                {verifiedPercent}% в реестре
                              </Text>
                            </VStack>
                          </Card>
                          <Card elevation="low" padding={4}>
                            <VStack gap={0.5}>
                              <Text type="supporting" color="secondary">
                                База студентов
                              </Text>
                              <Heading level={2}>{registryCount}</Heading>
                              <Text
                                type="supporting"
                                xstyle={styles.kpiSuccessText}>
                                Активных записей
                              </Text>
                            </VStack>
                          </Card>
                        </Grid>

                        {renderReasonsCard()}
                        {renderRepeatStudentsCard()}
                      </>
                    )}
                  </VStack>
                ) : null}

                {/* Mobile Students Registry Tab */}
                {activeTab === 'registry' && isAdmin ? (
                  <VStack gap={3} width="100%">
                    {renderRegistryCard()}
                  </VStack>
                ) : null}
              </VStack>
            </LayoutContent>
          }
          footer={
            <LayoutFooter padding={0} xstyle={styles.stickyFooter}>
              <VStack width="100%">
                <Card
                  elevation="med"
                  padding={1.5}
                  width="100%"
                  xstyle={styles.dockCard}>
                  <HStack gap={1} hAlign="between" vAlign="center">
                    <Button
                      key={`dock-journal-${activeTab === 'journal'}`}
                      label="Журнал"
                      size="sm"
                      variant={activeTab === 'journal' ? 'primary' : 'ghost'}
                      onClick={() => setActiveTab('journal')}
                    />
                    {isAdmin ? (
                      <>
                        <Button
                          key={`dock-stats-${activeTab === 'stats' || activeTab === 'analytics'}`}
                          label="Статистика"
                          size="sm"
                          variant={
                            activeTab === 'stats' || activeTab === 'analytics'
                              ? 'primary'
                              : 'ghost'
                          }
                          onClick={() => setActiveTab('stats')}
                        />
                        <Button
                          key={`dock-registry-${activeTab === 'registry'}`}
                          label="Студенты"
                          size="sm"
                          variant={
                            activeTab === 'registry' ? 'primary' : 'ghost'
                          }
                          onClick={() => setActiveTab('registry')}
                        />
                      </>
                    ) : null}
                    <Button
                      key="dock-verify"
                      label="Вахта"
                      size="sm"
                      variant="ghost"
                      onClick={() => navigateTo('/verify')}
                    />
                  </HStack>
                </Card>
              </VStack>
            </LayoutFooter>
          }
        />
        {alertDialog.element}
      </>
    );
  }

  return (
    <>
      <AppShell
        height="auto"
        contentPadding={5}
        variant="surface"
        mobileNav={false}
        sideNav={
          <SideNav
            aria-label="Навигация консоли"
            header={
              <SideNavHeading
                heading="Пропуск РГСУ"
                subheading={
                  mode === 'guard' ? 'Пост охраны' : 'Админ-консоль'
                }
                icon={<Icon icon={BrandLogoMark} size="md" color="primary" />}
              />
            }
            footer={
              <Card variant="muted" padding={3}>
                <VStack gap={2}>
                  <VStack gap={0.5}>
                    <Text type="supporting" weight="semibold">
                      {user.displayName}
                    </Text>
                    <Text type="supporting" color="secondary">
                      {user.username} · {isAdmin ? 'Админ' : 'Вахта'}
                    </Text>
                  </VStack>
                  <Button
                    label="Выйти"
                    variant="ghost"
                    size="sm"
                    width="100%"
                    onClick={() => void handleLogout()}
                  />
                </VStack>
              </Card>
            }>
            <SideNavSection title="Разделы" isHeaderHidden>
              <SideNavItem
                label="Журнал заявок"
                icon={<Icon icon={ClipboardListIcon} />}
                isSelected={activeTab === 'journal'}
                onClick={() => setActiveTab('journal')}
              />
              {isAdmin ? (
                <SideNavItem
                  label="Аналитика и база"
                  icon={<Icon icon={BarChartIcon} />}
                  isSelected={activeTab !== 'journal'}
                  onClick={() => setActiveTab('analytics')}
                />
              ) : null}
              <SideNavItem
                label="Пост охраны (Вахта)"
                icon={<Icon icon={ShieldCheckIcon} />}
                onClick={() => navigateTo('/verify')}
              />
              <SideNavItem
                label="Форма студента"
                icon={<Icon icon={ArrowLeftIcon} />}
                onClick={() => navigateTo('/request')}
              />
            </SideNavSection>
          </SideNav>
        }>
        <VStack gap={4} width="100%" xstyle={styles.shrinkWrap}>
          <OfflineBanner />

          {activeTab === 'journal' ? (
            <>
              {/* Desktop Journal Header */}
              <HStack gap={3} hAlign="between" vAlign="center" wrap="wrap">
                <VStack gap={0.5}>
                  <Heading level={1}>Журнал заявок на пропуск</Heading>
                  <Text type="supporting" color="secondary">
                    Контроль выдачи, подтверждение по закрытому реестру и
                    экспорт CSV (,)
                  </Text>
                </VStack>
                <HStack gap={2} wrap="wrap" vAlign="center">
                  {isAdmin ? (
                    <>
                      <Button
                        label="Фильтры"
                        variant={filtersOpen ? 'primary' : 'ghost'}
                        size="md"
                        icon={<Icon icon={FilterIcon} size="sm" />}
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
                        label="Экспорт CSV (,)"
                        variant="primary"
                        size="md"
                        icon={<Icon icon={DownloadIcon} size="sm" />}
                        href={exportUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      />
                    </>
                  ) : null}
                  <Button
                    label="Обновить"
                    variant="secondary"
                    size="md"
                    isLoading={listLoading}
                    onClick={() => void loadPasses()}
                  />
                </HStack>
              </HStack>

              {/* Desktop 4 KPI Cards */}
              <Grid
                columns={{minWidth: 200, max: 4, repeat: 'fit'}}
                gap={3}
                width="100%">
                <Card elevation="low" padding={4}>
                  <VStack gap={0.5}>
                    <Text type="supporting" color="secondary">
                      Заявок за период
                    </Text>
                    <Heading level={2}>{summaryTotal}</Heading>
                    <Text type="supporting" xstyle={styles.kpiSuccessText}>
                      Уникальных: {stats?.summary.uniqueStudents ?? totalPasses}
                    </Text>
                  </VStack>
                </Card>
                <Card elevation="low" padding={4}>
                  <VStack gap={0.5}>
                    <Text type="supporting" color="secondary">
                      Ожидают решения
                    </Text>
                    <Heading level={2}>{summaryPending}</Heading>
                    <Text
                      type="supporting"
                      xstyle={
                        summaryPending > 0
                          ? styles.kpiWarningText
                          : styles.kpiSuccessText
                      }>
                      {summaryPending > 0
                        ? 'Требуется проверка'
                        : 'Все обработаны'}
                    </Text>
                  </VStack>
                </Card>
                <Card elevation="low" padding={4}>
                  <VStack gap={0.5}>
                    <Text type="supporting" color="secondary">
                      Найдено в реестре
                    </Text>
                    <Heading level={2}>{verifiedPercent}%</Heading>
                    <Text type="supporting" xstyle={styles.kpiSuccessText}>
                      {summaryVerified} из {summaryTotal} студентов
                    </Text>
                  </VStack>
                </Card>
                <Card elevation="low" padding={4}>
                  <VStack gap={0.5}>
                    <Text type="supporting" color="secondary">
                      Проходов сегодня
                    </Text>
                    <Heading level={2}>{summaryEntered}</Heading>
                    <Text type="supporting" color="secondary">
                      Выдано:{' '}
                      {stats?.summary.issued ??
                        passes.filter(p => p.status === 'issued').length}
                    </Text>
                  </VStack>
                </Card>
              </Grid>

              {/* Desktop Toolbar */}
              <Card elevation="low" padding={3} width="100%">
                <VStack gap={3} width="100%">
                  <HStack gap={3} hAlign="between" vAlign="center" wrap="wrap">
                    {isAdmin ? (
                      <SegmentedControl
                        label="Период"
                        size="sm"
                        value={periodPreset}
                        onChange={handlePresetChange}>
                        <SegmentedControlItem value="today" label="Сегодня" />
                        <SegmentedControlItem value="7d" label="7 дней" />
                        <SegmentedControlItem value="30d" label="30 дней" />
                        <SegmentedControlItem
                          value="custom"
                          label="Свой период"
                        />
                      </SegmentedControl>
                    ) : null}

                    <TextInput
                      label="Поиск по журналу"
                      isLabelHidden
                      startIcon={<Icon icon={SearchIcon} size="sm" />}
                      placeholder="Поиск по ФИО, № или коду..."
                      value={searchQuery}
                      onChange={setSearchQuery}
                      width={isAdmin ? 320 : '100%'}
                      hasClear
                    />
                  </HStack>

                  {isAdmin && periodPreset === 'custom' ? (
                    <Grid
                      columns={{minWidth: 160, max: 2, repeat: 'fit'}}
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

                  {isAdmin && filtersOpen ? renderFilterGrid(false) : null}
                </VStack>
              </Card>

              {/* Desktop Data Table */}
              {passes.length === 0 ? (
                <Card elevation="low" padding={5} width="100%">
                  <EmptyState
                    title="Заявок за выбранный период нет"
                    description="Измените фильтры или диапазон дат."
                    isCompact
                  />
                </Card>
              ) : (
                <Card elevation="low" padding={0} width="100%">
                  <Table
                    data={passes}
                    columns={columns}
                    idKey="id"
                    density="compact"
                    dividers="rows"
                    hasHover
                  />
                </Card>
              )}
            </>
          ) : isAdmin ? (
            /* Desktop Analytics & Registry View */
            <>
              <HStack gap={3} hAlign="between" vAlign="center" wrap="wrap">
                <Heading level={1}>Аналитика и реестр студентов</Heading>
                <SegmentedControl
                  label="Период статистики"
                  size="sm"
                  value={periodPreset}
                  onChange={handlePresetChange}>
                  <SegmentedControlItem value="today" label="Сегодня" />
                  <SegmentedControlItem value="7d" label="7 дней" />
                  <SegmentedControlItem value="30d" label="30 дней" />
                  <SegmentedControlItem value="custom" label="Свой период" />
                </SegmentedControl>
              </HStack>

              {periodPreset === 'custom' ? (
                <Card elevation="low" padding={3} width="100%">
                  <Grid
                    columns={{minWidth: 160, max: 2, repeat: 'fit'}}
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
                </Card>
              ) : null}

              {statsLoading && !stats ? (
                <Card elevation="low" padding={5} width="100%">
                  <HStack gap={3} hAlign="center">
                    <Spinner size="md" />
                    <Text type="body">Расчёт статистики...</Text>
                  </HStack>
                </Card>
              ) : (
                <Grid
                  columns={{minWidth: 340, max: 2, repeat: 'fit'}}
                  gap={4}
                  width="100%">
                  {renderReasonsCard()}
                  {renderRepeatStudentsCard()}
                </Grid>
              )}

              {renderRegistryCard()}
            </>
          ) : null}
        </VStack>
      </AppShell>
      {alertDialog.element}
    </>
  );
}
