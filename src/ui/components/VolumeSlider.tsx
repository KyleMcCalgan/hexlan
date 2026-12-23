import { useEffect, useId, useRef, type CSSProperties } from 'react';
import { t } from '@/i18n';
import { useSoundStore } from '@/stores';
import { Art } from '../art';

/** How loud the sound effects of this phone are (PF-02). Far left is silent. */
export function VolumeSlider() {
  const volume = useSoundStore((s) => s.volume);
  const setVolume = useSoundStore((s) => s.setVolume);
  const play = useSoundStore((s) => s.play);
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const percent = Math.round(volume * 100);
  // React's onChange fires all through a drag; only the browser's own `change` means the finger let go.
  useEffect(() => {
    const slider = input.current;
    if (slider === null) return;
    const judge = () => {
      play('gain');
    };
    slider.addEventListener('change', judge);
    return () => {
      slider.removeEventListener('change', judge);
    };
  }, [play]);
  return (
    <div className="volume">
      <label className="volume-name" htmlFor={id}>
        <Art name={percent === 0 ? 'soundOff' : 'soundOn'} size={22} />
        {t('menu.volume')}
      </label>
      <input
        ref={input}
        id={id}
        type="range"
        min={0}
        max={100}
        step={5}
        value={percent}
        aria-valuetext={percent === 0 ? t('menu.volumeOff') : t('menu.volumeAt', { n: percent })}
        style={{ '--fill': volume } as CSSProperties}
        onChange={(event) => {
          setVolume(Number(event.target.value) / 100);
        }}
      />
    </div>
  );
}
