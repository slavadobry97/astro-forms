import {lazy, Suspense, useEffect, useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Center} from '@astryxdesign/core/Center';
import {Icon} from '@astryxdesign/core/Icon';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Theme} from '@astryxdesign/core/theme';
import {themes} from '../../astryx-themes';
import {ConfirmationPassView} from '../features/pass-ticket/ConfirmationPassView';
import {PassRequestForm} from '../features/request-form/PassRequestForm';
import {WelcomePage} from '../features/welcome/WelcomePage';
import {
  clearActivePass,
  loadActivePass,
  subscribePassStorageChange,
} from '../shared/storage/passStorage';
import type {IssuedPass} from '../shared/types/pass';
import {ArrowLeftIcon, ArrowRightIcon} from '../shared/ui/AppIcons';
import {AppShell} from '../shared/ui/AppShell';
import {OfflineBanner} from '../shared/ui/OfflineBanner';
import {navigateTo, parseRoute, type AppRoute} from './routes';

const VerifyPassPage = lazy(() => import('../features/verify/VerifyPassPage'));
const AdminPage = lazy(() => import('../features/admin/AdminPage'));

export function App() {
  const [route, setRoute] = useState<AppRoute>(() => parseRoute());
  const [activePass, setActivePass] = useState<IssuedPass | null>(() =>
    loadActivePass(),
  );

  useEffect(() => {
    const onPopState = () => setRoute(parseRoute());
    window.addEventListener('popstate', onPopState);
    const unsubStorage = subscribePassStorageChange(() => {
      setActivePass(loadActivePass());
    });
    return () => {
      window.removeEventListener('popstate', onPopState);
      unsubStorage();
    };
  }, []);

  if (route.name === 'admin' || route.name === 'guard') {
    return (
      <Suspense
        fallback={
          <Center padding={6}>
            <Spinner size="lg" />
          </Center>
        }>
        <AdminPage mode={route.name} />
      </Suspense>
    );
  }

  if (route.name === 'verify') {
    return (
      <AppShell
        contentWidth={880}
        hideChromeOnMobile
        headerEnd={
          <Button
            label="На главную"
            variant="ghost"
            size="sm"
            icon={<Icon icon={ArrowLeftIcon} />}
            onClick={() => navigateTo('/')}
          />
        }>
        <OfflineBanner />
        <Suspense
          fallback={
            <Center padding={6}>
              <Spinner size="lg" />
            </Center>
          }>
          <VerifyPassPage
            id={route.id}
            sig={route.sig}
            initialCode={route.code}
          />
        </Suspense>
      </AppShell>
    );
  }

  if (route.name === 'ticket' && activePass) {
    return (
      <AppShell
        contentWidth={960}
        hideChromeOnMobile
        headerEnd={
          <Button
            label="Оформить новую заявку"
            variant="ghost"
            size="sm"
            icon={<Icon icon={ArrowLeftIcon} />}
            onClick={() => navigateTo('/request')}
          />
        }>
        <OfflineBanner />
        <ConfirmationPassView
          pass={activePass}
          onBack={() => navigateTo('/')}
          onResetPass={() => {
            clearActivePass();
            setActivePass(null);
            navigateTo('/request');
          }}
        />
      </AppShell>
    );
  }

  if (route.name === 'request' || (route.name === 'ticket' && !activePass)) {
    return (
      <AppShell
        contentWidth={1020}
        hideChromeOnMobile
        headerEnd={
          <Button
            label="Вход для сотрудников"
            variant="ghost"
            size="sm"
            endContent={<Icon icon={ArrowRightIcon} />}
            onClick={() => navigateTo('/admin')}
          />
        }>
        <OfflineBanner />
        <PassRequestForm
          existingPass={activePass}
          onOpenExistingPass={() => navigateTo('/ticket')}
          onPassIssued={pass => {
            setActivePass(pass);
            navigateTo('/ticket');
          }}
        />
      </AppShell>
    );
  }

  return (
    <Theme theme={themes['rgsu-welcome']} mode="dark">
      <WelcomePage
        activePass={activePass}
        onStartRequest={() => navigateTo('/request')}
        onOpenTicket={() =>
          navigateTo(activePass ? '/ticket' : '/verify')
        }
      />
    </Theme>
  );
}
