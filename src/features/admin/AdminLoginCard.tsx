import {useState, type FormEvent} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {FormLayout} from '@astryxdesign/core/FormLayout';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import {navigateTo} from '../../app/routes';
import {ApiError, loginAdmin} from '../../shared/api/passApi';
import type {AdminUser} from '../../shared/types/pass';
import {ArrowLeftIcon} from '../../shared/ui/AppIcons';
import {BrandLogoMark} from '../../shared/ui/BrandLogoMark';

interface AdminLoginCardProps {
  title: string;
  onSuccess: (user: AdminUser) => void;
}

export function AdminLoginCard({title, onSuccess}: AdminLoginCardProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const runLogin = async () => {
    if (loading) return;
    if (!username.trim() || !password) {
      setError('Введите логин и пароль.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await loginAdmin(username.trim(), password);
      onSuccess(res.user);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Ошибка входа. Проверьте подключение.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runLogin();
  };

  return (
    <Card elevation="low" padding={5} maxWidth={420} width="100%">
      <form onSubmit={handleSubmit} noValidate>
        <VStack gap={4}>
          <VStack gap={2} hAlign="start">
            <Icon icon={BrandLogoMark} size="lg" color="primary" />
            <VStack gap={0.5}>
              <Heading level={2}>Служебный вход</Heading>
              <Text type="supporting" color="secondary">
                {title}. Сессия действует 8 часов.
              </Text>
            </VStack>
          </VStack>

          {error ? <Banner status="error" title={error} /> : null}

          <FormLayout direction="vertical" defaultOptionality="required">
            <TextInput
              label="Логин сотрудника"
              value={username}
              onChange={setUsername}
              autoComplete="username"
              width="100%"
            />
            <TextInput
              label="Пароль"
              type="password"
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
              width="100%"
            />
          </FormLayout>

          <VStack gap={2} width="100%">
            <Button
              type="submit"
              label={loading ? 'Выполняется вход...' : 'Войти в консоль'}
              variant="primary"
              size="lg"
              width="100%"
              isLoading={loading}
              onClick={e => {
                e.preventDefault();
                void runLogin();
              }}
            />
            <Button
              label="К форме студента"
              variant="ghost"
              size="md"
              width="100%"
              icon={<Icon icon={ArrowLeftIcon} />}
              onClick={() => navigateTo('/request')}
            />
          </VStack>
        </VStack>
      </form>
    </Card>
  );
}
