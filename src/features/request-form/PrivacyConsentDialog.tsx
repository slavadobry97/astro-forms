import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {
  HStack,
  Layout,
  LayoutContent,
  LayoutFooter,
  VStack,
} from '@astryxdesign/core/Layout';
import {Button} from '@astryxdesign/core/Button';
import {Text} from '@astryxdesign/core/Text';
import {Link} from '@astryxdesign/core/Link';
import {UNIVERSITY_INFO} from '../../config/university';

interface PrivacyConsentDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PrivacyConsentDialog({
  isOpen,
  onOpenChange,
}: PrivacyConsentDialogProps) {
  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      width={460}
      purpose="info">
      <Layout
        header={
          <DialogHeader
            title="Обработка персональных данных"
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
            <HStack hAlign="end">
              <Button
                label="Понятно"
                variant="primary"
                onClick={() => onOpenChange(false)}
              />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}
