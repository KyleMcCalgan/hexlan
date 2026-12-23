import { useState } from 'react';
import { t } from '@/i18n';
import { useReplayStore } from '@/stores';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { Toggle } from '../components/Options';
import { durationText } from '../game/summary';
import { titleOf, type ListedGame } from './replay-text';

/** One game: its name, whether it is kept, and what else can be done with it. */
export function ReplayOptions({
  game,
  onWatch,
  onDelete,
  onClose,
}: {
  game: ListedGame;
  onWatch: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const { rename, setKept } = useReplayStore.getState();
  const [name, setName] = useState(game.name);
  return (
    <Dialog
      title={<span className="truncate">{titleOf(game)}</span>}
      onClose={onClose}
      testId="replay-options"
    >
      <form
        className="flex flex-col gap-1"
        onSubmit={(event) => {
          event.preventDefault();
          rename(game.gameId, name.trim());
          onClose();
        }}
      >
        <label htmlFor="replay-name" className="group-title mb-0">
          {t('replays.name')}
        </label>
        <div className="flex gap-2">
          <input
            id="replay-name"
            type="text"
            value={name}
            maxLength={40}
            aria-describedby="replay-name-hint"
            className="field min-w-0"
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
          <Button type="submit">{t('replays.saveName')}</Button>
        </div>
        <p id="replay-name-hint" className="text-center text-sm text-ink-700">
          {t('replays.nameHint')}
        </p>
      </form>
      <Toggle
        label={t('replays.keep')}
        note={t('replays.keepNote')}
        checked={game.kept}
        states={[t('replays.off'), t('replays.on')]}
        onChange={(kept) => {
          setKept(game.gameId, kept);
        }}
      />
      <p className="text-center text-sm font-bold">
        {t('replays.facts', {
          time: durationText(game.durationMs),
          turns: game.turns,
          moves: game.moves,
        })}
      </p>
      <div className="grid grid-cols-2 gap-2 [&>*>button]:w-full">
        <Button variant="primary" onClick={onWatch}>
          {t('replays.watch')}
        </Button>
        <Button variant="danger" onClick={onDelete}>
          {t('replays.delete')}
        </Button>
      </div>
    </Dialog>
  );
}
