import { t } from '@/i18n';
import { useSoundStore } from '@/stores';
import { Art } from '../art';
import { Button } from './Button';

/** Turns the sound effects of this phone on or off. */
export function SoundButton() {
  const on = useSoundStore((s) => s.on);
  const setOn = useSoundStore((s) => s.setOn);
  return (
    <Button
      onClick={() => {
        setOn(!on);
      }}
    >
      <Art name={on ? 'soundOn' : 'soundOff'} size={22} />
      {t(on ? 'menu.soundOn' : 'menu.soundOff')}
    </Button>
  );
}
