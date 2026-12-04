// The rgsu-pass theme. `astryx experimental theme editor` wrote this file once and never changes it again.
// The checked settings live in rgsu-pass.settings.json and the generated rgsu-pass.settings.ts;
// change them with `astryx experimental theme editor set rgsu-pass ...`. Add your own changes below: they win over the settings.
import {defineTheme} from '@astryxdesign/core/theme';
import {rgsuPassSettings} from './rgsu-pass.settings';

export const rgsuPassTheme = defineTheme({
  extends: rgsuPassSettings,
  name: 'rgsu-pass',
});
