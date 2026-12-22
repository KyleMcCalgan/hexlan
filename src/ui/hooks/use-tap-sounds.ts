import { useEffect } from 'react';
import { useSoundStore } from '@/stores';

/** Every button makes the same small sound, and one that is unavailable the sound for "not allowed". */
export function useTapSounds(): void {
  const play = useSoundStore((s) => s.play);
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const control = target?.closest('button, summary, input[type=radio], input[type=checkbox]');
      if (control === null || control === undefined) return;
      play(control.getAttribute('aria-disabled') === 'true' ? 'stop' : 'tap');
    };
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('click', onClick);
    };
  }, [play]);
}
