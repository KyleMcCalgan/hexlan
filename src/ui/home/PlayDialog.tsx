import { Suspense, useEffect, useRef, useState } from 'react';
import { t } from '@/i18n';
import { useRoomStore, useScreenStore, useSessionStore } from '@/stores';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { Waiting } from '../components/MenuPage';
import { OnlineStep } from '../online/OnlineStep';
import { Art } from '../art';
import { DailyButton } from '../daily/DailyButton';
import { DailyStep, OpponentStep } from '../opponent/on-demand';
import { Portrait } from '../opponent/Portrait';
import { useHasUnfinished } from '../components/ResumeCard';
import { prepareGame } from '../screens/game-page';

/** Behind the Play card: the name of this player, and the ways to play, alone or together (D-127). */
export function PlayDialog({ onClose }: { onClose: () => void }) {
  const navigate = useScreenStore((s) => s.navigate);
  const playerName = useSessionStore((s) => s.playerName);
  const setPlayerName = useSessionStore((s) => s.setPlayerName);
  const createHost = useSessionStore((s) => s.createHost);
  const setRejoining = useSessionStore((s) => s.setRejoining);
  const unfinished = useHasUnfinished();
  useEffect(prepareGame, []);
  const [error, setError] = useState<string | null>(null);
  const [opener] = useState(() => document.activeElement);
  const field = useRef<HTMLInputElement>(null);
  /** The second step: the daily island, which opponent, or a room on the internet. */
  const [step, setStep] = useState<'daily' | 'alone' | 'online' | null>(null);
  /** The name is a small label until somebody wants to change it. */
  const [naming, setNaming] = useState(() => playerName.trim() === '');
  const online = useSessionStore((s) => s.deps?.online !== undefined);
  const invite = useRoomStore((s) => s.invite);
  const dailyButton = useRef<HTMLButtonElement>(null);
  const aloneButton = useRef<HTMLButtonElement>(null);
  const onlineButton = useRef<HTMLButtonElement>(null);
  const before = useRef(step);
  useEffect(() => {
    // The step took the focus along when it went.
    if (step === null && before.current !== null)
      ({ daily: dailyButton, alone: aloneButton, online: onlineButton })[
        before.current
      ].current?.focus();
    before.current = step;
  }, [step]);

  const name = playerName.trim();
  const needName = name === '' ? t('home.nameNeeded') : undefined;
  const askName = (reason: string) => {
    setError(reason);
    field.current?.focus();
  };
  // Only somebody without a name has to type; for everybody else the keyboard stays away.
  // The dialog takes the focus first: its effect runs before this one.
  useEffect(() => {
    if (useSessionStore.getState().playerName.trim() === '') field.current?.focus();
    // Back to the card, so that the keyboard goes on where it was.
    return () => {
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, [opener]);

  return (
    <Dialog
      title={t(
        step === 'daily'
          ? 'daily.title'
          : step === 'alone'
            ? 'computer.title'
            : step === 'online'
              ? 'online.title'
              : 'home.play',
      )}
      onClose={onClose}
      onStepBack={
        step !== null
          ? () => {
              setStep(null);
            }
          : undefined
      }
      wide={step === 'alone' || step === 'daily'}
      testId="play"
    >
      {step === 'online' ? (
        <OnlineStep name={name} />
      ) : step === 'daily' ? (
        <Suspense fallback={<Waiting>{t('common.opening')}</Waiting>}>
          <DailyStep name={name} />
        </Suspense>
      ) : step === 'alone' ? (
        <Suspense fallback={<Waiting>{t('common.opening')}</Waiting>}>
          <OpponentStep name={name} />
        </Suspense>
      ) : (
        <>
          {naming ? (
            <>
              <label className="name-field">
                {t('home.nameLabel')}
                <input
                  ref={field}
                  type="text"
                  value={playerName}
                  maxLength={20}
                  autoComplete="nickname"
                  aria-describedby="player-name-hint"
                  onChange={(event) => {
                    setError(null);
                    setPlayerName(event.target.value);
                  }}
                  className="field text-center"
                />
              </label>
              {error === null ? (
                <p id="player-name-hint" className="text-center text-sm text-ink-700">
                  {t('home.nameHint')}
                </p>
              ) : (
                <p
                  id="player-name-hint"
                  role="alert"
                  className="text-center text-sm font-bold text-bad"
                >
                  {error}
                </p>
              )}
            </>
          ) : (
            <button
              type="button"
              className="name-label"
              data-testid="name-label"
              onClick={() => {
                setNaming(true);
                // The field is there after this event.
                window.setTimeout(() => field.current?.select());
              }}
            >
              <span className="truncate">{name}</span>
              <span className="name-change">{t('home.nameChange')}</span>
            </button>
          )}
          {/* One gold button only: going on comes first while there is a game to go back to. */}
          <div className="play-ways" data-invited={invite !== null}>
            <section aria-labelledby="play-alone">
              <h3 id="play-alone">{t('home.alone')}</h3>
              <DailyButton
                ref={dailyButton}
                onOpen={() => {
                  if (needName !== undefined) {
                    askName(needName);
                    return;
                  }
                  setError(null);
                  setStep('daily');
                }}
              />
              <Button
                ref={aloneButton}
                className="play-line"
                disabledReason={needName}
                onUnavailable={askName}
                onClick={() => {
                  setError(null);
                  setStep('alone');
                }}
              >
                <Portrait level="relaxed" size={36} />
                <span>
                  {t('computer.title')} <small>{t('computer.choiceHelp')}</small>
                </span>
              </Button>
            </section>
            <section aria-labelledby="play-together">
              <h3 id="play-together">{t('home.together')}</h3>
              <div className="play-pair">
                <Button
                  variant={unfinished || invite !== null ? 'secondary' : 'primary'}
                  className="play-tile"
                  disabledReason={needName}
                  onUnavailable={askName}
                  onClick={() => {
                    const result = createHost(name);
                    if (result.ok) navigate('lobby');
                    else setError(t('home.hostFailed', { reason: result.error.code }));
                  }}
                >
                  <Art name="settlement" size={36} />
                  <span>
                    {t('home.hostButton')} <small>{t('home.hostHelp')}</small>
                  </span>
                </Button>
                <Button
                  className="play-tile"
                  disabledReason={needName}
                  onUnavailable={askName}
                  onClick={() => {
                    setRejoining(false);
                    navigate('join');
                  }}
                >
                  <Art name="cards" size={36} />
                  <span>
                    {t('home.joinButton')} <small>{t('home.joinHelp')}</small>
                  </span>
                </Button>
              </div>
              {online ? (
                <Button
                  ref={onlineButton}
                  variant={invite === null ? 'secondary' : 'primary'}
                  className="play-line play-online"
                  disabledReason={needName}
                  onUnavailable={askName}
                  onClick={() => {
                    setError(null);
                    setStep('online');
                  }}
                >
                  <Art name="harbour" size={34} />
                  <span>
                    {invite === null ? t('online.button') : t('home.joinButton')}{' '}
                    <small>
                      {invite === null ? t('online.buttonHelp') : `${t('online.code')} ${invite}`}
                    </small>
                  </span>
                </Button>
              ) : null}
            </section>
          </div>
        </>
      )}
    </Dialog>
  );
}
