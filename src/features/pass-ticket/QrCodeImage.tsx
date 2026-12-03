import {useMemo} from 'react';
import * as stylex from '@stylexjs/stylex';
import {renderSVG} from 'uqr';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {VStack} from '@astryxdesign/core/VStack';
import {Text} from '@astryxdesign/core/Text';
import {
  radiusVars,
  spacingVars,
} from '@astryxdesign/core/theme/tokens.stylex';

const styles = stylex.create({
  qrBox: {
    // Explicit white quiet-zone required so turnstile scanners read QR in dark mode
    backgroundColor: '#ffffff',
    padding: spacingVars['--spacing-3'],
    borderRadius: radiusVars['--radius-element'],
    display: 'inline-flex',
  },
  qrImg: {
    display: 'block',
    width: '176px',
    height: '176px',
  },
});

interface QrCodeImageProps {
  value: string;
  caption?: string;
}

export function QrCodeImage({value, caption}: QrCodeImageProps) {
  const dataUri = useMemo(() => {
    const svg = renderSVG(value, {
      ecc: 'M',
      border: 2,
      pixelSize: 6,
      whiteColor: '#ffffff',
      blackColor: '#000000',
    });
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }, [value]);

  return (
    <Card padding={4} variant="muted">
      <Center axis="horizontal">
        <VStack gap={2} hAlign="center">
          <Center xstyle={styles.qrBox}>
            <img
              src={dataUri}
              alt="QR-код подтверждения заявки на пропуск"
              width={176}
              height={176}
              {...stylex.props(styles.qrImg)}
            />
          </Center>
          {caption ? (
            <Text type="supporting" color="secondary" justify="center">
              {caption}
            </Text>
          ) : null}
        </VStack>
      </Center>
    </Card>
  );
}
