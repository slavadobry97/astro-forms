import type {ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {
  Layout,
  LayoutContent,
  LayoutFooter,
  LayoutHeader,
} from '@astryxdesign/core/Layout';
import {HStack} from '@astryxdesign/core/HStack';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';
import {Link} from '@astryxdesign/core/Link';
import {UNIVERSITY_INFO} from '../../config/university';
import {navigateTo} from '../../app/routes';
import {useMaxWidth} from '../hooks/useViewport';
import {BrandLogoMark} from './BrandLogoMark';

const styles = stylex.create({
  headerBrand: {
    minWidth: 0,
    flex: 1,
  },
  contentInner: {
    minWidth: 0,
    width: '100%',
  },
});

interface AppShellProps {
  title?: string;
  subtitle?: string;
  headerEnd?: ReactNode;
  contentWidth?: number;
  children: ReactNode;
  showAdminNav?: boolean;
  hideChromeOnMobile?: boolean;
  hideFooter?: boolean;
}

export function AppShell({
  title,
  subtitle,
  headerEnd,
  contentWidth = 1000,
  children,
  showAdminNav = true,
  hideChromeOnMobile = false,
  hideFooter = false,
}: AppShellProps) {
  const isCompact = useMaxWidth(639);
  const isMobile = useMaxWidth(899);

  if (hideChromeOnMobile && isMobile) {
    return (
      <Layout
        height="auto"
        contentWidth={contentWidth}
        padding={4}
        content={
          <LayoutContent isScrollable={false}>
            <VStack gap={3} xstyle={styles.contentInner}>
              {children}
            </VStack>
          </LayoutContent>
        }
      />
    );
  }

  return (
    <Layout
      height="auto"
      contentWidth={contentWidth}
      padding={isCompact ? 3 : 5}
      defaultHasDividers
      header={
        <LayoutHeader paddingBlockEnd={3}>
          <VStack gap={isCompact ? 2 : 3}>
            <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
              <Link
                href="/"
                onClick={e => {
                  e.preventDefault();
                  navigateTo('/');
                }}>
                <HStack gap={2} vAlign="center" xstyle={styles.headerBrand}>
                  <Icon
                    icon={BrandLogoMark}
                    size={isCompact ? 'md' : 'lg'}
                    color="primary"
                  />
                  <HStack gap={2} vAlign="center" wrap="wrap">
                    <Text type="body" color="primary" weight="semibold">
                      {UNIVERSITY_INFO.shortName}
                    </Text>
                    {!isCompact ? (
                      <Text type="supporting" color="secondary">
                        pass.rgsu.by
                      </Text>
                    ) : null}
                  </HStack>
                </HStack>
              </Link>
              {headerEnd ?? null}
            </HStack>

            {title ? (
              <VStack gap={0.5}>
                <Heading level={isCompact ? 2 : 1} accessibilityLevel={1}>
                  {title}
                </Heading>
                {subtitle ? (
                  <Text type="supporting" color="secondary">
                    {subtitle}
                  </Text>
                ) : null}
              </VStack>
            ) : null}
          </VStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent isScrollable={false}>
          <VStack gap={isCompact ? 3 : 4} xstyle={styles.contentInner}>
            {children}
          </VStack>
        </LayoutContent>
      }
      footer={
        hideFooter ? undefined : (
          <LayoutFooter>
            <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
              <Text type="supporting" color="secondary">
                {UNIVERSITY_INFO.shortName} · pass.rgsu.by
              </Text>
              {showAdminNav ? (
                <HStack gap={3} wrap="wrap">
                  <Link
                    href="/verify"
                    type="supporting"
                    color="secondary"
                    onClick={e => {
                      e.preventDefault();
                      navigateTo('/verify');
                    }}>
                    Вахта
                  </Link>
                  <Link
                    href="/admin"
                    type="supporting"
                    color="secondary"
                    onClick={e => {
                      e.preventDefault();
                      navigateTo('/admin');
                    }}>
                    Администратор
                  </Link>
                </HStack>
              ) : null}
            </HStack>
          </LayoutFooter>
        )
      }
    />
  );
}
