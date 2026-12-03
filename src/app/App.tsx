import {lazy, Suspense, useEffect, useState} from 'react';
import {Center} from '@astryxdesign/core/Center';
import {Spinner} from '@astryxdesign/core/Spinner';
import {UNIVERSITY_INFO} from '../config/university';
import {ConfirmationPassView} from '../features/pass-ticket/ConfirmationPassView';
import {PassRequestForm} from '../features/request-form/PassRequestForm';
import {
  clearActivePass,
  loadActivePass,
  subscribePassStorageChange,
} from '../shared/storage/passStorage';
import type {IssuedPass} from '../shared/types/pass';
import {AppShell} from '../shared/ui/AppShell';
import {OfflineBanner} from '../shared/ui/OfflineBanner';
import {parseRoute, type AppRoute} from './routes';

const VerifyPassPage = lazy(() => import('../features/verify/VerifyPassPage'));
const AdminPage = lazy(() => import('../features/admin/AdminPage'));

export function App() {
  const [route, setRoute] = useState<AppRoute>(() => parseRoute());
  const [activePass, setActivePass] = useState<IssuedPass | null>(() =>
    loadActivePass(),
  );
  const [viewMode, setViewMode] = useState<'form' | 'ticket'>(() =>
    loadActivePass() ? 'ticket' : 'form',
  );

  useEffect(() => {
    const onPopState = () => setRoute(parseRoute());
    window.addEventListener('popstate', onPopState);
    const unsubStorage = subscribePassStorageChange(() => {
      const updated = loadActivePass();
      setActivePass(updated);
      if (!updated) {
        setViewMode('form');
      }
    });
    return () => {
      window.removeEventListener('popstate', onPopState);
      unsubStorage();
    };
  }, []);

  if (route.name === 'verify') {
    return (
      <AppShell
        title="Проверка заявки (Вахта)"
        subtitle="Сверка электронного подтверждения и QR-кода"
        contentWidth={600}>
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

  if (route.name === 'admin' || route.name === 'guard') {
    return (
      <AppShell
        title={
          route.name === 'guard'
            ? 'Журнал вахты (Сегодня)'
            : 'Панель администратора'
        }
        subtitle={
          route.name === 'guard'
            ? 'Оперативный контроль заявок на вход'
            : 'Статистика, управление статусами, экспорт и реестр студентов'
        }
        contentWidth={960}
        showAdminNav={false}>
        <OfflineBanner />
        <Suspense
          fallback={
            <Center padding={6}>
              <Spinner size="lg" />
            </Center>
          }>
          <AdminPage mode={route.name} />
        </Suspense>
      </AppShell>
    );
  }

  const showingTicket = viewMode === 'ticket' && activePass !== null;

  return (
    <AppShell
      title={
        showingTicket ? 'Электронное подтверждение' : UNIVERSITY_INFO.formTitle
      }
      subtitle={
        showingTicket
          ? 'Предъявите экран дежурному на вахте'
          : UNIVERSITY_INFO.formSubtitle
      }
      contentWidth={560}>
      <OfflineBanner />
      {showingTicket && activePass ? (
        <ConfirmationPassView
          pass={activePass}
          onResetPass={() => {
            clearActivePass();
            setActivePass(null);
            setViewMode('form');
          }}
        />
      ) : (
        <PassRequestForm
          existingPass={activePass}
          onOpenExistingPass={() => setViewMode('ticket')}
          onPassIssued={pass => {
            setActivePass(pass);
            setViewMode('ticket');
          }}
        />
      )}
    </AppShell>
  );
}
