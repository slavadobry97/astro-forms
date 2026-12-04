import {useEffect, useState} from 'react';
import {Card} from '@astryxdesign/core/Card';
import {HStack} from '@astryxdesign/core/HStack';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import {Text} from '@astryxdesign/core/Text';

interface LiveAntiScreenshotClockProps {
  isExpired: boolean;
  compact?: boolean;
}

function formatMinskNow(now: Date): string {
  try {
    return new Intl.DateTimeFormat('ru-BY', {
      timeZone: 'Europe/Minsk',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(now);
  } catch {
    return now.toLocaleString('ru-RU');
  }
}

export function formatMinskTime(now: Date): string {
  try {
    return new Intl.DateTimeFormat('ru-BY', {
      timeZone: 'Europe/Minsk',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(now);
  } catch {
    return now.toLocaleTimeString('ru-RU');
  }
}

export function LiveAntiScreenshotClock({
  isExpired,
  compact = false,
}: LiveAntiScreenshotClockProps) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (compact) {
    return (
      <Card padding={1.5} variant="muted">
        <HStack gap={1.5} vAlign="center">
          <StatusDot
            variant={isExpired ? 'error' : 'success'}
            isPulsing={!isExpired}
            label={isExpired ? 'Срок истёк' : 'Живой экран'}
          />
          <Text type="supporting" weight="semibold" hasTabularNumbers>
            {formatMinskTime(now)} · Минск
          </Text>
        </HStack>
      </Card>
    );
  }

  return (
    <Card padding={3} variant="muted">
      <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
        <HStack gap={2} vAlign="center">
          <StatusDot
            variant={isExpired ? 'error' : 'success'}
            isPulsing={!isExpired}
            label={isExpired ? 'Срок истёк' : 'Живой экран'}
          />
          <Text type="supporting" weight="medium">
            {isExpired ? 'Талон недействителен' : 'Живое время (Минск)'}
          </Text>
        </HStack>
        <Text type="code" weight="semibold" hasTabularNumbers>
          {formatMinskNow(now)}
        </Text>
      </HStack>
    </Card>
  );
}
