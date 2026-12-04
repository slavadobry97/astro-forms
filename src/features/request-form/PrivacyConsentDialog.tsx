import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Divider} from '@astryxdesign/core/Divider';
import {Icon} from '@astryxdesign/core/Icon';
import {
  HStack,
  Layout,
  LayoutContent,
  LayoutFooter,
  VStack,
} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {Text} from '@astryxdesign/core/Text';
import {UNIVERSITY_INFO} from '../../config/university';
import {useMaxWidth} from '../../shared/hooks/useViewport';
import {ShieldCheckIcon} from '../../shared/ui/AppIcons';

interface PrivacyConsentDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PrivacyConsentDialog({
  isOpen,
  onOpenChange,
}: PrivacyConsentDialogProps) {
  const isCompact = useMaxWidth(639);

  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      width={480}
      purpose="info">
      <Layout
        header={
          <DialogHeader
            title="Обработка персональных данных"
            subtitle="Закон Республики Беларусь от 07.05.2021 № 99-З"
            startContent={<Icon icon={ShieldCheckIcon} color="info" size="md" />}
            onOpenChange={() => onOpenChange(false)}
          />
        }
        content={
          <LayoutContent>
            <VStack gap={3}>
              <Text type="body">
                Отправляя заявку, вы даёте согласие Минскому филиалу РГСУ на
                обработку указанных персональных данных (ФИО, курс, направление
                подготовки, форма обучения, номер телефона и адрес электронной
                почты) в соответствии с Законом Республики Беларусь от
                07.05.2021 № 99-З «О защите персональных данных».
              </Text>
              <Text type="body">
                Цель обработки — регистрация обращения на оформление
                временного или постоянного пропуска, проверка подлинности
                электронного подтверждения на вахте и обратная связь со
                студентом.
              </Text>
              <Divider />
              <Text type="supporting" color="secondary">
                Срок хранения записей в системе ограничен регламентом и не
                превышает 90 дней. Подробная информация размещена в{' '}
                <Link
                  href={UNIVERSITY_INFO.privacyPolicyUrl}
                  isExternalLink
                  type="supporting">
                  Политике конфиденциальности rgsu.by
                </Link>
                .
              </Text>
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter>
            <HStack hAlign="end" width="100%">
              <Button
                label="Понятно"
                variant="primary"
                width={isCompact ? '100%' : undefined}
                onClick={() => onOpenChange(false)}
              />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}
