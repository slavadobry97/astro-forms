import {useImperativeAlertDialog} from '@astryxdesign/core/AlertDialog';
import * as stylex from '@stylexjs/stylex';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {Code} from '@astryxdesign/core/Code';
import {Divider} from '@astryxdesign/core/Divider';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {
  MetadataList,
  MetadataListItem,
} from '@astryxdesign/core/MetadataList';
import {Text} from '@astryxdesign/core/Text';
import {Timestamp} from '@astryxdesign/core/Timestamp';
import {useToast} from '@astryxdesign/core/Toast';
import {VStack} from '@astryxdesign/core/VStack';
import {buildAppUrl, navigateTo} from '../../app/routes';
import {UNIVERSITY_INFO} from '../../config/university';
import {useMaxWidth} from '../../shared/hooks/useViewport';
import {isStorageVolatile} from '../../shared/storage/passStorage';
import type {IssuedPass, PassStatus} from '../../shared/types/pass';
import {
  ArrowLeftIcon,
  CopyIcon,
  QrCodeIcon,
} from '../../shared/ui/AppIcons';
import {LiveAntiScreenshotClock} from './LiveAntiScreenshotClock';
import {QrCodeImage} from './QrCodeImage';
import {usePassExpiry} from './usePassExpiry';

const styles = stylex.create({
  fullWidth: {
    width: '100%',
    minWidth: 0,
    maxWidth: '100%',
  },
});

interface ConfirmationPassViewProps {
  pass: IssuedPass;
  onResetPass: () => void;
  onBack?: () => void;
}

const STATUS_BADGE: Record<
  PassStatus,
  {
    label: string;
    variant:
      | 'info'
      | 'success'
      | 'warning'
      | 'error'
      | 'neutral'
      | 'green';
  }
> = {
  pending: {label: 'ОЖИДАЕТ СОГЛАСОВАНИЯ', variant: 'info'},
  approved: {label: 'ПОДТВЕРЖДЕНА', variant: 'green'},
  issued: {label: 'ВЫДАН ВРЕМЕННЫЙ ПРОПУСК', variant: 'green'},
  completed: {label: 'ЗАКРЫТА', variant: 'neutral'},
  revoked: {label: 'АННУЛИРОВАНА', variant: 'error'},
};

export function ConfirmationPassView({
  pass,
  onResetPass,
  onBack,
}: ConfirmationPassViewProps) {
  const showToast = useToast();
  const alertDialog = useImperativeAlertDialog();
  const isMobile = useMaxWidth(899);
  const {isExpired, isExpiringSoon} = usePassExpiry(pass);

  const isRevoked = pass.status === 'revoked';
  const isInactive = isExpired || isRevoked;
  const statusMeta = STATUS_BADGE[pass.status] ?? STATUS_BADGE.pending;
  const statusLabel = isExpired ? 'ИСТЁК' : statusMeta.label;
  const statusVariant = isExpired ? 'error' : statusMeta.variant;

  const reasonText = `${pass.reasonLabel}${pass.reasonOther ? ` (${pass.reasonOther})` : ''}`;
  const groupCourseText = `${pass.groupName ? `${pass.groupName} · ` : ''}${pass.course} курс`;
  const validityText = isRevoked
    ? 'Аннулирован'
    : isExpired
      ? 'Срок действия истёк'
      : `Сегодня до ${UNIVERSITY_INFO.expiryHourLabel}`;

  const verifyPath = `/verify?id=${encodeURIComponent(pass.id)}&sig=${encodeURIComponent(pass.sig)}`;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(`${pass.id} (${pass.verifyCode})`);
      showToast({body: 'Номер заявки и код скопированы', type: 'info'});
    } catch {
      showToast({body: 'Не удалось скопировать в буфер', type: 'error'});
    }
  };

  const handleRequestNew = () => {
    alertDialog.show({
      title: 'Подать новую заявку?',
      description: `Текущее подтверждение № ${pass.id} (код ${pass.verifyCode}) будет скрыто на этом устройстве. Если вы ещё не прошли вахту, сначала покажите этот экран дежурному.`,
      actionLabel: 'Скрыть и оформить новую',
      cancelLabel: 'Оставить подтверждение',
      actionVariant: 'destructive',
      onAction: () => {
        onResetPass();
      },
    });
  };

  const topBanners = (
    <>
      {isStorageVolatile() ? (
        <Banner
          status="warning"
          title="Ограниченное хранилище браузера"
          description="В приватном режиме вкладки данные не сохраняются. Не закрывайте окно или сделайте фото номера заявки."
        />
      ) : null}

      {isInactive ? (
        <Banner
          status="error"
          title={isRevoked ? 'ЗАЯВКА АННУЛИРОВАНА' : 'СРОК ДЕЙСТВИЯ ИСТЁК'}
          description="Для входа на территорию оформите новую заявку или обратитесь в бюро пропусков."
          endContent={
            isMobile ? undefined : (
              <Badge label={statusLabel} variant={statusVariant} />
            )
          }
        />
      ) : null}

      {isExpiringSoon && !isInactive ? (
        <Banner
          status="warning"
          title="Срок действия талона скоро истекает"
          description={`Талон действителен сегодня до ${UNIVERSITY_INFO.expiryHourLabel}.`}
        />
      ) : null}
    </>
  );

  const documentReminderBanner = (
    <Banner
      status="warning"
      title="Предъявите вместе со студенческим билетом или паспортом"
      description="Без документа, удостоверяющего личность, временный пропуск не выдаётся. Передача подтверждения или QR-кода третьим лицам запрещена."
    />
  );

  if (isMobile) {
    return (
      <VStack gap={4} width="100%" xstyle={styles.fullWidth}>
        {topBanners}

        <HStack gap={2} hAlign="between" vAlign="center" width="100%">
          <IconButton
            label="Назад"
            icon={<Icon icon={ArrowLeftIcon} />}
            variant="secondary"
            onClick={() => (onBack ? onBack() : navigateTo('/'))}
          />
          <Heading level={3}>Талон № {pass.id}</Heading>
          <IconButton
            label="Копировать код талона"
            icon={<Icon icon={QrCodeIcon} />}
            variant="secondary"
            onClick={handleCopyCode}
          />
        </HStack>

        <Card elevation="low" padding={4} width="100%">
          <VStack gap={3} width="100%" xstyle={styles.fullWidth}>
            <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
              <Badge label={statusLabel} variant={statusVariant} />
              <LiveAntiScreenshotClock compact isExpired={isInactive} />
            </HStack>

            <Card variant="muted" padding={4} width="100%">
              <Center axis="horizontal">
                <VStack gap={3} hAlign="center" xstyle={styles.fullWidth}>
                  <QrCodeImage value={pass.verifyUrl} size={168} framed={false} />
                  <HStack gap={1.5} hAlign="center" vAlign="center" wrap="wrap">
                    <Text type="supporting" weight="medium">
                      Код для вахты:
                    </Text>
                    <Code>{pass.verifyCode}</Code>
                  </HStack>
                </VStack>
              </Center>
            </Card>

            <MetadataList
              columns="single"
              label={{position: 'start', width: '7rem'}}
              xstyle={styles.fullWidth}>
              <MetadataListItem label="Студент">{pass.fullName}</MetadataListItem>
              <MetadataListItem label="Группа / курс">
                {groupCourseText} · {pass.studyForm}
              </MetadataListItem>
              <MetadataListItem label="Причина">{reasonText}</MetadataListItem>
              <MetadataListItem label="Действует">
                {validityText}
              </MetadataListItem>
            </MetadataList>
          </VStack>
        </Card>

        {documentReminderBanner}

        <VStack gap={2}>
          <Button
            label="Проверить талон (Вахта)"
            variant="secondary"
            size="lg"
            width="100%"
            href={buildAppUrl(verifyPath)}
            onClick={e => {
              e.preventDefault();
              navigateTo(verifyPath);
            }}
          />
          <Button
            label="Оформить новую заявку"
            variant="primary"
            size="lg"
            width="100%"
            onClick={handleRequestNew}
          />
        </VStack>

        {alertDialog.element}
      </VStack>
    );
  }

  return (
    <VStack gap={4} width="100%">
      {topBanners}

      <Grid columns={{minWidth: 320, max: 2}} gap={5} align="start">
        <Card elevation="low" padding={5}>
          <VStack gap={4}>
            <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
              <Heading level={2}>Талон № {pass.id}</Heading>
              <Badge label={statusLabel} variant={statusVariant} />
            </HStack>

            <Card variant="muted" padding={4}>
              <HStack gap={4} vAlign="center" wrap="wrap">
                <QrCodeImage value={pass.verifyUrl} size={144} framed={false} />
                <VStack gap={1.5}>
                  <Text type="supporting" color="secondary">
                    Код проверки
                  </Text>
                  <Heading level={2}>{pass.verifyCode}</Heading>
                  <LiveAntiScreenshotClock compact isExpired={isInactive} />
                  <Text type="supporting" color="secondary">
                    {isInactive
                      ? validityText
                      : `Действует сегодня (${pass.validDate}) до ${UNIVERSITY_INFO.expiryHourLabel}`}
                  </Text>
                </VStack>
              </HStack>
            </Card>

            <Divider />

            <MetadataList columns="single">
              <MetadataListItem label="ФИО">{pass.fullName}</MetadataListItem>
              <MetadataListItem label="Группа и курс">
                {groupCourseText} · {pass.program}
              </MetadataListItem>
              <MetadataListItem label="Форма обучения">
                {pass.studyForm}
              </MetadataListItem>
              <MetadataListItem label="Причина">{reasonText}</MetadataListItem>
              <MetadataListItem label="Сверка по реестру">
                {pass.registryVerified
                  ? 'Подтверждён по базе Филиала'
                  : 'Ожидает сверки по документу'}
              </MetadataListItem>
              <MetadataListItem label="Время подачи">
                <Timestamp
                  value={pass.issuedAt}
                  format="date_time"
                  timezoneID="Europe/Minsk"
                  type="body"
                  color="primary"
                  hasTooltip={false}
                />
              </MetadataListItem>
            </MetadataList>
          </VStack>
        </Card>

        <Card elevation="low" padding={5}>
          <VStack gap={4}>
            <VStack gap={1}>
              <Heading level={3}>Предъявление на вахте</Heading>
              <Text type="supporting" color="secondary">
                Покажите экран с QR-кодом или назовите код проверки дежурному на
                вахте.
              </Text>
            </VStack>

            {documentReminderBanner}

            <VStack gap={2}>
              <Button
                label="Проверить талон (Вахта)"
                variant="primary"
                size="lg"
                width="100%"
                href={buildAppUrl(verifyPath)}
                onClick={e => {
                  e.preventDefault();
                  navigateTo(verifyPath);
                }}
              />
              <Button
                label="Оформить новую заявку"
                variant="secondary"
                size="lg"
                width="100%"
                onClick={handleRequestNew}
              />
              <Button
                label="Копировать код"
                variant="ghost"
                size="md"
                width="100%"
                icon={<Icon icon={CopyIcon} />}
                onClick={handleCopyCode}
              />
            </VStack>
          </VStack>
        </Card>
      </Grid>

      {alertDialog.element}
    </VStack>
  );
}
