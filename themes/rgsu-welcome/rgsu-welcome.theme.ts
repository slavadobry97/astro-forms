// The rgsu-welcome theme. `astryx experimental theme editor` wrote this file once and never changes it again.
// The checked settings live in rgsu-welcome.settings.json and the generated rgsu-welcome.settings.ts;
// change them with `astryx experimental theme editor set rgsu-welcome ...`. Add your own changes below: they win over the settings.
import {defineTheme} from '@astryxdesign/core/theme';
import {rgsuWelcomeSettings} from './rgsu-welcome.settings';

export const rgsuWelcomeTheme = defineTheme({
  extends: rgsuWelcomeSettings,
  name: 'rgsu-welcome',
});
