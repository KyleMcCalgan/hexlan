import type { Fog } from '@/engine';
import { t } from '@/i18n';
import { Button } from '../../components/Button';

/** What the tiles in fog hide (D-129): what they give, their number, or both. Never nothing. */
export function FogKind({ fog, onChange }: { fog: Fog; onChange: (fog: Fog) => void }) {
  const button = (what: 'tiles' | 'numbers', other: 'tiles' | 'numbers') => (
    <Button
      variant={fog[what] === true ? 'primary' : 'secondary'}
      aria-pressed={fog[what] === true}
      onClick={() => {
        // With only this one hidden, a tap changes over to the other.
        if (fog[what] !== true) onChange({ ...fog, [what]: true });
        else onChange({ [other]: true });
      }}
    >
      {t(`editor.fog.${what}`)}
    </Button>
  );
  return (
    <div className="ed-kinds" role="group" aria-label={t('editor.fog.hides')}>
      <span aria-hidden="true">{t('editor.fog.hides')}</span>
      {button('tiles', 'numbers')}
      {button('numbers', 'tiles')}
    </div>
  );
}
