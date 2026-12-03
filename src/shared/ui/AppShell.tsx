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
  headerText: {
    minWidth: 0,
    flex: 1,
  },
  contentInner: {
    minWidth: 0,
  },
});

interface AppShellProps {
  title: string;
  subtitle?: string;
  headerEnd?: ReactNode;
  contentWidth?: number;
  children: ReactNode;
  showAdminNav?: boolean;
}

export function AppShell({
  title,
  subtitle,
  headerEnd,
  contentWidth = 560,
  children,
  showAdminNav = true,
}: AppShellProps) {
  const isCompact = useMaxWidth(639);

  return (
    <Layout
      height="auto"
      contentWidth={contentWidth}
      padding={isCompact ? 3 : 5}
      defaultHasDividers
      header={
        <LayoutHeader paddingBlockEnd={3}>
          <HStack gap={isCompact ? 2 : 3} hAlign="between" vAlign="center">
            <HStack gap={isCompact ? 2 : 3} vAlign="center" width="100%">
              <Icon
                icon={BrandLogoMark}
                size={isCompact ? 'md' : 'lg'}
                color="accent"
              />
              <VStack gap={0.5} xstyle={styles.headerText}>
                <Text type="supporting" color="secondary" weight="semibold">
                  {UNIVERSITY_INFO.shortName}
                </Text>
                <Heading level={isCompact ? 2 : 1} accessibilityLevel={1}>
                  {title}
                </Heading>
                {subtitle ? (
                  <Text type="supporting" color="secondary">
                    {subtitle}
                  </Text>
                ) : null}
              </VStack>
            </HStack>
            {headerEnd ?? null}
          </HStack>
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
        <LayoutFooter>
          <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
            <Text type="supporting" color="secondary">
              {UNIVERSITY_INFO.shortName} · pass.rgsu.by
            </Text>
            {showAdminNav ? (
              <HStack gap={3} wrap="wrap">
                <Link
                  href="/guard"
                  type="supporting"
                  color="secondary"
                  onClick={e => {
                    e.preventDefault();
                    navigateTo('/guard');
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
      }
    />
  );
}
