import {useState, type FormEvent} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {FormLayout} from '@astryxdesign/core/FormLayout';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import {ApiError, loginAdmin} from '../../shared/api/passApi';
import type {AdminUser} from '../../shared/types/pass';

interface AdminLoginCardProps {
  title: string;
  onSuccess: (user: AdminUser) => void;
}

export function AdminLoginCard({title, onSuccess}: AdminLoginCardProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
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

  return (
    <Card padding={5}>
      <form onSubmit={handleSubmit} noValidate>
        <VStack gap={4}>
          <VStack gap={1}>
            <Heading level={2}>{title}</Heading>
            <Text type="supporting" color="secondary">
              Вход по служебному логину и паролю. Сессия действует 8 часов.
            </Text>
          </VStack>

          {error ? <Banner status="error" title={error} /> : null}

          <FormLayout direction="vertical" defaultOptionality="required">
            <TextInput
              label="Логин"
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

          <Button
            type="submit"
            label={loading ? 'Выполняется вход...' : 'Войти'}
            variant="primary"
            size="lg"
            width="100%"
            isLoading={loading}
          />
        </VStack>
      </form>
    </Card>
  );
}
