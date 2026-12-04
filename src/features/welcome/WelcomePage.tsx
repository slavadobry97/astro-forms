import {useEffect, useState} from 'react';
import * as stylex from '@stylexjs/stylex';
import {Badge} from '@astryxdesign/core/Badge';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {Icon} from '@astryxdesign/core/Icon';
import {Link} from '@astryxdesign/core/Link';
import {
  MetadataList,
  MetadataListItem,
} from '@astryxdesign/core/MetadataList';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {
  colorVars,
  radiusVars,
  spacingVars,
} from '@astryxdesign/core/theme/tokens.stylex';
import {navigateTo} from '../../app/routes';
import {UNIVERSITY_INFO} from '../../config/university';
import {useMaxWidth} from '../../shared/hooks/useViewport';
import type {IssuedPass} from '../../shared/types/pass';
import {
  ArrowRightIcon,
  ClockIcon,
  QrCodeIcon,
  ShieldCheckIcon,
} from '../../shared/ui/AppIcons';
import {OfflineBanner} from '../../shared/ui/OfflineBanner';
import {formatMinskTime} from '../pass-ticket/LiveAntiScreenshotClock';
import {QrCodeImage} from '../pass-ticket/QrCodeImage';

const BUILDING_HERO_URL = `${import.meta.env.BASE_URL}images/rgsu-building-hero.jpg`;

const styles = stylex.create({
  pageRoot: {
    minHeight: '100dvh',
    width: '100%',
    backgroundColor: colorVars['--color-background-body'],
    color: colorVars['--color-text-primary'],
    overflowX: 'clip',
  },
  mobileColumn: {
    width: '100%',
    maxWidth: '28rem',
    minHeight: '100dvh',
    marginInline: 'auto',
    paddingInline: spacingVars['--spacing-5'],
    paddingBlock: spacingVars['--spacing-5'],
  },
  mobileHeroStage: {
    position: 'relative',
    width: '100%',
  },
  mobileBrandOverlay: {
    position: 'absolute',
    insetInline: 0,
    insetBlockStart: 0,
    zIndex: 2,
  },
  darkEmblemBox: {
    width: spacingVars['--spacing-11'],
    height: spacingVars['--spacing-11'],
    flexShrink: 0,
    backgroundColor: colorVars['--color-background-muted'],
    borderRadius: radiusVars['--radius-element'],
  },
  mobileHeroImage: {
    display: 'block',
    width: '100%',
    maxHeight: '19rem',
    objectFit: 'contain',
    marginInline: 'auto',
    maskImage:
      'radial-gradient(ellipse 82% 84% at 50% 46%, black 52%, transparent 98%)',
  },
  darkFeatureIconBox: {
    width: spacingVars['--spacing-10'],
    height: spacingVars['--spacing-10'],
    flexShrink: 0,
    backgroundColor: colorVars['--color-background-muted'],
    borderRadius: radiusVars['--radius-element'],
  },
  flexText: {
    minWidth: 0,
    flex: 1,
  },
  desktopContainer: {
    width: '100%',
    maxWidth: '72rem',
    marginInline: 'auto',
    paddingInline: spacingVars['--spacing-6'],
  },
  desktopTopBar: {
    paddingBlockStart: spacingVars['--spacing-5'],
  },
  desktopMainGrid: {
    minHeight: 'calc(100dvh - 5rem)',
    paddingBlock: spacingVars['--spacing-6'],
  },
  desktopHeroImage: {
    display: 'block',
    width: '100%',
    maxHeight: '26rem',
    objectFit: 'contain',
    marginInline: 'auto',
    maskImage:
      'radial-gradient(ellipse 82% 84% at 50% 46%, black 52%, transparent 98%)',
  },
  liveSuccessText: {
    color: colorVars['--color-text-success'],
  },
});

export interface WelcomePageProps {
  activePass: IssuedPass | null;
  onStartRequest: () => void;
  onOpenTicket: () => void;
}

const SAMPLE_VERIFY_CODE = '7F3A-9C';
const SAMPLE_VERIFY_URL = `https://pass.rgsu.by/verify?code=${SAMPLE_VERIFY_CODE}`;

const WELCOME_HIGHLIGHTS = [
  {
    icon: QrCodeIcon,
    title: 'Талон № 2026-00001 и QR',
    description: 'Мгновенная выдача и живое время Минска',
  },
  {
    icon: ShieldCheckIcon,
    title: 'Сверка по закрытому реестру',
    description: 'Без ввода логина — достаточно указать ФИО',
  },
  {
    icon: ClockIcon,
    title: `Работает офлайн до ${UNIVERSITY_INFO.expiryHourLabel}`,
    description: 'Сохранённый талон всегда открыт на экране',
  },
] as const;

function formatGroupCourse(pass: IssuedPass | null): string {
  if (!pass) {
    return 'ЮР-21 · 2 курс · Очная';
  }
  if (pass.groupName) {
    return `${pass.groupName} · ${pass.course} курс · ${pass.studyForm}`;
  }
  return `${pass.course} курс · ${pass.program} · ${pass.studyForm}`;
}

export function WelcomePage({
  activePass,
  onStartRequest,
  onOpenTicket,
}: WelcomePageProps) {
  const isMobile = useMaxWidth(899);
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    if (isMobile) return;
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isMobile]);

  const secondaryCtaLabel = activePass
    ? 'Мой активный талон'
    : 'Проверить талон';

  if (isMobile) {
    return (
      <VStack width="100%" xstyle={styles.pageRoot}>
        <VStack gap={4} justify="between" xstyle={styles.mobileColumn}>
          <VStack gap={4} width="100%">
            <OfflineBanner />

            <VStack xstyle={styles.mobileHeroStage}>
              <HStack
                gap={2}
                hAlign="between"
                vAlign="center"
                xstyle={styles.mobileBrandOverlay}>
                <Center xstyle={styles.darkEmblemBox}>
                  <Text type="body" weight="bold" color="primary">
                    РГ
                  </Text>
                </Center>
                <Text type="supporting" weight="semibold" color="primary">
                  pass.rgsu.by
                </Text>
              </HStack>

              <img
                src={BUILDING_HERO_URL}
                alt="Минский филиал РГСУ"
                {...stylex.props(styles.mobileHeroImage)}
              />
            </VStack>

            <VStack gap={2} hAlign="center" width="100%">
              <Heading
                level={1}
                type="display-3"
                weight="bold"
                justify="center">
                Временный пропуск
                <br />в РГСУ за минуту
              </Heading>
              <Text type="supporting" color="secondary" justify="center">
                Минский филиал. Закажите электронный талон со смартфона и
                покажите QR-код дежурному на вахте.
              </Text>
            </VStack>

            <VStack gap={3} width="100%">
              {WELCOME_HIGHLIGHTS.map(item => (
                <HStack key={item.title} gap={3} vAlign="center" width="100%">
                  <Center xstyle={styles.darkFeatureIconBox}>
                    <Icon icon={item.icon} size="sm" color="primary" />
                  </Center>
                  <VStack gap={0.5} xstyle={styles.flexText}>
                    <Text type="supporting" weight="semibold" color="primary">
                      {item.title}
                    </Text>
                    <Text type="supporting" color="secondary">
                      {item.description}
                    </Text>
                  </VStack>
                </HStack>
              ))}
            </VStack>
          </VStack>

          <VStack gap={3} width="100%" paddingBlockStart={2}>
            <Button
              label="Оформить пропуск"
              variant="primary"
              size="lg"
              width="100%"
              onClick={onStartRequest}
            />
            <Button
              label={secondaryCtaLabel}
              variant="secondary"
              size="lg"
              width="100%"
              onClick={onOpenTicket}
            />
            <Center axis="horizontal" paddingBlockStart={1}>
              <Link
                href="/admin"
                color="secondary"
                type="supporting"
                onClick={e => {
                  e.preventDefault();
                  navigateTo('/admin');
                }}>
                <HStack gap={1.5} vAlign="center">
                  <Text type="supporting" color="secondary" weight="medium">
                    Вход для вахты и деканата
                  </Text>
                  <Icon icon={ArrowRightIcon} size="sm" color="secondary" />
                </HStack>
              </Link>
            </Center>
          </VStack>
        </VStack>
      </VStack>
    );
  }

  const ticketNumber = activePass
    ? `Талон № ${activePass.id}`
    : 'Талон № 2026-00001';
  const verifyCode = activePass ? activePass.verifyCode : SAMPLE_VERIFY_CODE;
  const verifyUrl = activePass ? activePass.verifyUrl : SAMPLE_VERIFY_URL;
  const registryText = activePass
    ? activePass.registryVerified
      ? 'Подтверждено по закрытому реестру'
      : 'Ожидает сверки по документу'
    : 'Подтверждено по закрытому реестру';

  return (
    <VStack width="100%" xstyle={styles.pageRoot}>
      <VStack xstyle={styles.desktopContainer}>
        <HStack
          gap={3}
          hAlign="between"
          vAlign="center"
          width="100%"
          xstyle={styles.desktopTopBar}>
          <HStack gap={3} vAlign="center">
            <Center xstyle={styles.darkEmblemBox}>
              <Text type="body" weight="bold" color="primary">
                РГ
              </Text>
            </Center>
            <Text type="body" weight="semibold" color="primary">
              {UNIVERSITY_INFO.shortName}
            </Text>
            <Text type="supporting" color="secondary">
              pass.rgsu.by
            </Text>
          </HStack>

          <Button
            label="Вход для сотрудников"
            variant="ghost"
            size="sm"
            endContent={<Icon icon={ArrowRightIcon} />}
            onClick={() => navigateTo('/admin')}
          />
        </HStack>

        <OfflineBanner />

        <VStack justify="center" width="100%" xstyle={styles.desktopMainGrid}>
          <Grid
            columns={{minWidth: 340, max: 2}}
            gap={8}
            align="center"
            width="100%">
            <VStack gap={5} hAlign="start">
              <Heading level={1} type="display-2" weight="bold">
                Временный пропуск
                <br />в РГСУ за одну минуту
              </Heading>

              <Text type="body" color="secondary">
                Заполните короткую форму студента без ввода логина: система
                сверит данные по закрытому реестру факультета и сразу выдаст
                электронный талон с QR-кодом.
              </Text>

              <VStack gap={3} width="100%">
                {WELCOME_HIGHLIGHTS.map(item => (
                  <HStack
                    key={item.title}
                    gap={3}
                    vAlign="center"
                    width="100%">
                    <Center xstyle={styles.darkFeatureIconBox}>
                      <Icon icon={item.icon} size="sm" color="primary" />
                    </Center>
                    <VStack gap={0.5} xstyle={styles.flexText}>
                      <Text type="supporting" weight="semibold" color="primary">
                        {item.title}
                      </Text>
                      <Text type="supporting" color="secondary">
                        {item.description}
                      </Text>
                    </VStack>
                  </HStack>
                ))}
              </VStack>

              <HStack gap={3} wrap="wrap">
                <Button
                  label="Оформить пропуск"
                  variant="primary"
                  size="lg"
                  onClick={onStartRequest}
                />
                <Button
                  label={secondaryCtaLabel}
                  variant="secondary"
                  size="lg"
                  onClick={onOpenTicket}
                />
              </HStack>

              <Link
                href="/verify"
                color="secondary"
                type="supporting"
                onClick={e => {
                  e.preventDefault();
                  navigateTo('/verify');
                }}>
                <HStack gap={1.5} vAlign="center">
                  <Text type="supporting" color="secondary" weight="medium">
                    Проверка талона дежурным вахты (/verify)
                  </Text>
                  <Icon icon={ArrowRightIcon} size="sm" color="secondary" />
                </HStack>
              </Link>
            </VStack>

            <VStack gap={4} hAlign="center" width="100%">
              <img
                src={BUILDING_HERO_URL}
                alt="Минский филиал РГСУ"
                {...stylex.props(styles.desktopHeroImage)}
              />

              <Card variant="default" padding={4} width="100%">
                <VStack gap={3} width="100%">
                  <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
                    <Heading level={3}>{ticketNumber}</Heading>
                    <Badge
                      variant="green"
                      label={activePass ? 'Активный талон' : 'Одобрен'}
                    />
                  </HStack>

                  <HStack gap={4} vAlign="center" wrap="wrap">
                    <QrCodeImage value={verifyUrl} size={88} framed={false} />
                    <VStack gap={1} hAlign="start" xstyle={styles.flexText}>
                      <Text type="supporting" color="secondary">
                        Код проверки на вахте
                      </Text>
                      <Heading level={3} weight="bold">
                        {verifyCode}
                      </Heading>
                      <Text
                        type="supporting"
                        weight="semibold"
                        hasTabularNumbers
                        xstyle={styles.liveSuccessText}>
                        {formatMinskTime(now)} · Europe/Minsk
                      </Text>
                    </VStack>
                  </HStack>

                  <MetadataList columns="single">
                    <MetadataListItem label="Студент">
                      {activePass
                        ? activePass.fullName
                        : 'Петрова Анна Михайловна'}
                    </MetadataListItem>
                    <MetadataListItem label="Группа / курс">
                      {formatGroupCourse(activePass)}
                    </MetadataListItem>
                    <MetadataListItem label="Сверка с базой">
                      {registryText}
                    </MetadataListItem>
                  </MetadataList>
                </VStack>
              </Card>
            </VStack>
          </Grid>
        </VStack>
      </VStack>
    </VStack>
  );
}
