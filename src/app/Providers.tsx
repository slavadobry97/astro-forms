import type {ReactNode} from 'react';
import {Theme} from '@astryxdesign/core/theme';
import {LayerProvider} from '@astryxdesign/core/Layer';
import {InternationalizationProvider} from '@astryxdesign/core/i18n';
import ruRU from '@astryxdesign/core/locales/ru-RU.generated.js';
import {themes, defaultThemeSlug} from '../../astryx-themes';

interface ProvidersProps {
  children: ReactNode;
}

export function Providers({children}: ProvidersProps) {
  return (
    <InternationalizationProvider
      locale="ru-RU"
      messages={{'ru-RU': ruRU}}
      calendar="gregory">
      <Theme theme={themes[defaultThemeSlug]}>
        <LayerProvider toast={{position: 'topEnd', maxVisible: 2}}>
          {children}
        </LayerProvider>
      </Theme>
    </InternationalizationProvider>
  );
}
