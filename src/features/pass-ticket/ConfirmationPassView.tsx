import {useImperativeAlertDialog} from '@astryxdesign/core/AlertDialog';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Code} from '@astryxdesign/core/Code';
import {Divider} from '@astryxdesign/core/Divider';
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
import {UNIVERSITY_INFO} from '../../config/university';
import {navigateTo} from '../../app/routes';
import {isStorageVolatile} from '../../shared/storage/passStorage';
import type {IssuedPass, PassStatus} from '../../shared/types/pass';
import {LiveAntiScreenshotClock} from './LiveAntiScreenshotClock';
import {QrCodeImage} from './QrCodeImage';
import {usePassExpiry} from './usePassExpiry';

interface ConfirmationPassViewProps {
  pass: IssuedPass;
  onResetPass: () => void;
}

const STATUS_BADGE: Record<
  PassStatus,
  {label: string; variant: 'info' | 'success' | 'warning' | 'error' | 'neutral'}
> = {
  pending: {label: 'ОЖИДАЕТ СОГЛАСОВАНИЯ', variant: 'info'},
  approved: {label: 'ПОДТВЕРЖДЕНА', variant: 'success'},
  issued: {label: 'ВЫДАН ВРЕМЕННЫЙ ПРОПУСК', variant: 'success'},
  completed: {label: 'ЗАКРЫТА', variant: 'neutral'},
  revoked: {label: 'АННУЛИРОВАНА', variant: 'error'},
};

export function ConfirmationPassView({
  pass,
  onResetPass,
}: ConfirmationPassViewProps) {
  const showToast = useToast();
  const alertDialog = useImperativeAlertDialog();
  const {isExpired, isExpiringSoon} = usePassExpiry(pass);

  const isRevoked = pass.status === 'revoked';
  const isInactive = isExpired || isRevoked;
  const statusMeta = STATUS_BADGE[pass.status] ?? STATUS_BADGE.pending;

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

  return (
    <VStack gap={4} width="100%">
      {isStorageVolatile() ? (
        <Banner
          status="warning"
          title="Ограниченное хранилище браузера"
          description="В приватном режиме вкладки данные не сохраняются. Не закрывайте окно или сделайте фото номера заявки."
        />
      ) : null}

      <Banner
        status={isInactive ? 'error' : 'success'}
        title={
          isRevoked
            ? 'ЗАЯВКА АННУЛИРОВАНА'
            : isExpired
              ? 'СРОК ДЕЙСТВИЯ ИСТЁК'
              : 'ЗАЯВКА ОТПРАВЛЕНА'
        }
        description={
          isInactive
            ? 'Для входа на территорию оформите новую заявку или обратитесь в бюро пропусков.'
            : `Предъявите экран на вахте. Действует сегодня (${pass.validDate}) до ${UNIVERSITY_INFO.expiryHourLabel}.`
        }
        endContent={
          <Badge
            label={isExpired ? 'ИСТЁК' : statusMeta.label}
            variant={isExpired ? 'error' : statusMeta.variant}
          />
        }
      />

      {isExpiringSoon && !isInactive ? (
        <Banner
          status="warning"
          title="Срок действия талона скоро истекает"
          description={`Талон действителен сегодня до ${UNIVERSITY_INFO.expiryHourLabel}.`}
        />
      ) : null}

      <LiveAntiScreenshotClock isExpired={isInactive} />

      <Card padding={4}>
        <VStack gap={3}>
          <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
            <VStack gap={0.5}>
              <Text type="supporting" color="secondary">
                Номер заявки / Код сверки
              </Text>
              <HStack gap={2} vAlign="center" wrap="wrap">
                <Heading level={2}>№ {pass.id}</Heading>
                <Code>{pass.verifyCode}</Code>
              </HStack>
            </VStack>
            <IconButton
              label="Копировать номер заявки"
              icon={<Icon icon="copy" />}
              variant="secondary"
              onClick={handleCopyCode}
            />
          </HStack>

          <Divider />

          <VStack gap={1}>
            <Heading level={3}>{pass.fullName}</Heading>
            <Text type="body" color="secondary">
              {pass.groupName ? `Группа ${pass.groupName} · ` : ''}
              {pass.course} курс · {pass.program} · {pass.studyForm}
            </Text>
          </VStack>

          <HStack gap={2} wrap="wrap">
            <Badge
              label={
                isInactive
                  ? 'НЕДЕЙСТВИТЕЛЕН'
                  : `Действителен сегодня до ${UNIVERSITY_INFO.expiryHourLabel}`
              }
              variant={isInactive ? 'error' : 'success'}
            />
            <Badge
              label={
                pass.registryVerified
                  ? 'Подтверждён по базе Филиала'
                  : 'Ожидает сверки по документу'
              }
              variant={pass.registryVerified ? 'info' : 'warning'}
            />
          </HStack>

          <Divider />

          <MetadataList columns="single">
            <MetadataListItem label="Причина обращения">
              {pass.reasonLabel}
              {pass.reasonOther ? ` (${pass.reasonOther})` : ''}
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

      <QrCodeImage
        value={pass.verifyUrl}
        caption="Покажите экран дежурному на вахте или дайте отсканировать QR-код"
      />

      <Banner
        status="warning"
        title="Предъявите вместе со студенческим билетом или паспортом"
        description="Без документа, удостоверяющего личность, временный пропуск не выдаётся. Передача подтверждения или QR-кода третьим лицам запрещена."
      />

      <VStack gap={2}>
        <Button
          label="Подать новую заявку"
          variant={isInactive ? 'primary' : 'secondary'}
          size="lg"
          width="100%"
          onClick={handleRequestNew}
        />
        <Button
          label="Проверить талон (Вахта)"
          variant="ghost"
          size="md"
          width="100%"
          onClick={() =>
            navigateTo(
              `/verify?id=${encodeURIComponent(pass.id)}&sig=${encodeURIComponent(pass.sig)}`,
            )
          }
        />
      </VStack>

      {alertDialog.element}
    </VStack>
  );
}
