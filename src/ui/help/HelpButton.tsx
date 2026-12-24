import { t } from '@/i18n';
import { useScreenStore } from '@/stores';
import { Art } from '../art';
import { HelpMark } from './HelpMark';

/** The way to the rulebook, as a row like the other pages of the home screen. */
export function HelpButton() {
  const navigate = useScreenStore((s) => s.navigate);
  return (
    <button
      type="button"
      className="card-row tally-button"
      data-testid="help-button"
      onClick={() => {
        navigate('help');
      }}
    >
      <HelpMark size={34} />
      <span className="flex min-w-0 grow flex-col text-left">
        <span className="text-lg font-extrabold">{t('help.title')}</span>
        <span className="text-sm text-ink-700">{t('help.about')}</span>
      </span>
      <Art name="chevron" size={18} />
    </button>
  );
}
