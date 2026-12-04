import {useCallback, useEffect, useState, type FormEvent} from 'react';
import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Code} from '@astryxdesign/core/Code';
import {Divider} from '@astryxdesign/core/Divider';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {Icon} from '@astryxdesign/core/Icon';
import {
  MetadataList,
  MetadataListItem,
} from '@astryxdesign/core/MetadataList';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Timestamp} from '@astryxdesign/core/Timestamp';
import {useToast} from '@astryxdesign/core/Toast';
import {VStack} from '@astryxdesign/core/VStack';
import {navigateTo} from '../../app/routes';
import {UNIVERSITY_INFO} from '../../config/university';
import {
  ApiError,
  updatePassStatus,
  verifyPass,
} from '../../shared/api/passApi';
import type {VerifyResponse} from '../../shared/types/pass';
import {
  ArrowLeftIcon,
  SearchIcon,
  ShieldCheckIcon,
} from '../../shared/ui/AppIcons';

const styles = stylex.create({
  searchField: {
    flex: 1,
    minWidth: 0,
  },
  studentIdentity: {
    minWidth: 0,
    flex: 1,
  },
});

interface VerifyPassPageProps {
  id: string;
  sig: string;
  initialCode: string;
}

function getTwoWordInitialsName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).join(' ') || fullName;
}

export default function VerifyPassPage({
  id,
  sig,
  initialCode,
}: VerifyPassPageProps) {
  const showToast = useToast();
  const [codeInput, setCodeInput] = useState(initialCode);
  const [loading, setLoading] = useState(Boolean((id && sig) || initialCode));
  const [busyAction, setBusyAction] = useState(false);
  const [result, setResult] = useState<VerifyResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const runVerify = useCallback(
    async (params: {id?: string; sig?: string; code?: string}) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await verifyPass(params);
        setResult(res);
      } catch (err) {
        setResult(null);
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : 'Не удалось выполнить проверку.',
        );
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (id && sig) {
      void runVerify({id, sig});
    } else if (initialCode) {
      void runVerify({code: initialCode});
    }
  }, [id, sig, initialCode, runVerify]);

  const handleManualCodeSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.trim().toUpperCase();
    if (!cleaned) return;
    void runVerify({code: cleaned});
  };

  const handleMarkEntered = async () => {
    if (!result?.pass) return;
    setBusyAction(true);
    try {
      const updated = await updatePassStatus({
        id: result.pass.id,
        status:
          result.pass.status === 'pending' ? 'approved' : result.pass.status,
        markEntered: true,
      });
      setResult(prev => (prev ? {...prev, pass: updated.pass} : prev));
      showToast({body: 'Проход отмечен в журнале', type: 'info'});
    } catch (err) {
      showToast({
        body: err instanceof ApiError ? err.message : 'Ошибка обновления',
        type: 'error',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleRevoke = async () => {
    if (!result?.pass) return;
    setBusyAction(true);
    try {
      const updated = await updatePassStatus({
        id: result.pass.id,
        status: 'revoked',
      });
      setResult(prev =>
        prev
          ? {
              ...prev,
              valid: false,
              effectiveStatus: 'revoked',
              pass: updated.pass,
            }
          : prev,
      );
      showToast({body: 'Заявка аннулирована', type: 'info'});
    } catch (err) {
      showToast({
        body: err instanceof ApiError ? err.message : 'Ошибка аннулирования',
        type: 'error',
      });
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <VStack gap={4} width="100%">
      <HStack gap={3} hAlign="between" vAlign="center">
        <VStack gap={0.5}>
          <Text type="supporting" color="secondary">
            Пост охраны · РГСУ
          </Text>
          <Heading level={2}>Проверка пропуска</Heading>
        </VStack>
        <Icon icon={ShieldCheckIcon} size="lg" color="primary" />
      </HStack>

      <Card elevation="low" padding={4}>
        <form onSubmit={handleManualCodeSubmit}>
          <HStack gap={2} vAlign="center">
            <TextInput
              label="Номер талона или код для вахты"
              isLabelHidden
              placeholder="№ 2026-00001 или код 7F3A-9C"
              startIcon={<Icon icon={SearchIcon} />}
              value={codeInput}
              onChange={setCodeInput}
              width="100%"
              containerXstyle={styles.searchField}
            />
            <Button
              type="submit"
              label="Проверить"
              variant="primary"
              isLoading={loading}
            />
          </HStack>
        </form>
      </Card>

      {loading ? (
        <Card elevation="low" padding={5}>
          <HStack gap={3} hAlign="center" vAlign="center">
            <Spinner size="md" />
            <Text type="body">Проверка подлинности заявки...</Text>
          </HStack>
        </Card>
      ) : null}

      {errorMsg ? (
        <Banner
          status="error"
          title="Проверка не пройдена"
          description={errorMsg}
        />
      ) : null}

      {result?.pass ? (
        <VStack gap={3}>
          <Banner
            status={result.valid ? 'success' : 'error'}
            title={
              result.valid
                ? 'ПРОПУСК ДЕЙСТВИТЕЛЕН · ЗАЯВКА ПОДТВЕРЖДЕНА'
                : result.effectiveStatus === 'revoked'
                  ? 'АННУЛИРОВАНА · ВХОД ЗАПРЕЩЁН'
                  : 'СРОК ДЕЙСТВИЯ ИСТЁК'
            }
            description={
              result.pass.enteredAt
                ? 'По этой заявке уже зафиксирован проход через вахту.'
                : `Сверьте ФИО на экране со студенческим билетом или паспортом. Действует до ${UNIVERSITY_INFO.expiryHourLabel}.`
            }
            endContent={
              <Badge
                label={result.valid ? 'АКТИВНА' : 'НЕДЕЙСТВИТЕЛЬНА'}
                variant={result.valid ? 'success' : 'error'}
              />
            }
          />

          {result.pass.scanCount > 2 ? (
            <Banner
              status="warning"
              title={`Повторное сканирование (${result.pass.scanCount} раз)`}
              description="Убедитесь, что подтверждение не пересылалось третьему лицу."
            />
          ) : null}

          <Card elevation="low" padding={4}>
            <VStack gap={3}>
              <HStack gap={3} vAlign="center">
                <Avatar
                  name={getTwoWordInitialsName(result.pass.fullName)}
                  alt={result.pass.fullName}
                  tooltip={result.pass.fullName}
                  size="lg"
                />
                <VStack gap={0.5} xstyle={styles.studentIdentity}>
                  <Heading level={3}>{result.pass.fullName}</Heading>
                  <Text type="supporting" color="secondary">
                    {result.pass.groupName ? `${result.pass.groupName} · ` : ''}
                    {result.pass.program} · {result.pass.course} курс ·{' '}
                    {result.pass.studyForm}
                  </Text>
                </VStack>
              </HStack>

              <Divider />

              <MetadataList columns="single">
                <MetadataListItem label="Номер / Код">
                  <Code>
                    № {result.pass.id} · {result.pass.verifyCode}
                  </Code>
                </MetadataListItem>
                <MetadataListItem label="Причина">
                  {result.pass.reasonLabel}
                  {result.pass.reasonOther
                    ? ` (${result.pass.reasonOther})`
                    : ''}
                </MetadataListItem>
                <MetadataListItem label="Сверка по базе">
                  {result.pass.registryVerified
                    ? 'Подтверждён в реестре студентов'
                    : 'Не найден в реестре (проверить документ)'}
                </MetadataListItem>
                <MetadataListItem label="Сканирований">
                  {result.pass.scanCount <= 1
                    ? `${result.pass.scanCount} (первый проход)`
                    : String(result.pass.scanCount)}
                </MetadataListItem>
                <MetadataListItem label="Подана">
                  <Timestamp
                    value={result.pass.issuedAt}
                    format="date_time"
                    timezoneID="Europe/Minsk"
                    type="body"
                    color="primary"
                    hasTooltip={false}
                  />
                </MetadataListItem>
              </MetadataList>

              {result.canManage ? (
                <>
                  <Divider />
                  <Grid columns={{minWidth: 240, max: 2}} gap={2}>
                    <Button
                      label="Отметить вход в корпус"
                      variant="primary"
                      size="lg"
                      width="100%"
                      isLoading={busyAction}
                      isDisabled={!result.valid}
                      onClick={handleMarkEntered}
                    />
                    <Button
                      label="Отозвать пропуск"
                      variant="destructive"
                      size="lg"
                      width="100%"
                      isLoading={busyAction}
                      isDisabled={result.effectiveStatus === 'revoked'}
                      onClick={handleRevoke}
                    />
                  </Grid>
                </>
              ) : null}
            </VStack>
          </Card>
        </VStack>
      ) : null}

      <Button
        label="На главную"
        variant="ghost"
        width="100%"
        icon={<Icon icon={ArrowLeftIcon} />}
        onClick={() => navigateTo('/')}
      />
    </VStack>
  );
}
