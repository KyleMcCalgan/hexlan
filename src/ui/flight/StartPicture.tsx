import type { Flyer } from '@/stores';
import { portrait } from './art';
import { f } from './text';

const FLYERS: readonly Flyer[] = ['sheep', 'gull', 'robber'];

/** The first picture: the name, who flies, and the best score so far. The sky around it takes the tap that starts. */
export function StartPicture({
  flyer,
  scarf,
  best,
  ready,
  onChoose,
}: {
  flyer: Flyer;
  scarf: string;
  best: number;
  /** False for the moment in which the pictures are drawn. */
  ready: boolean;
  onChoose: (flyer: Flyer) => void;
}) {
  return (
    <div className="fl-start">
      <div className="fl-top">
        <h2 className="ribbon fl-name">{f('title')}</h2>
        {best > 0 ? <p className="fl-chip">{f('best', { score: best })}</p> : null}
      </div>
      <div className="fl-bottom">
        <fieldset className="fl-who">
          <legend className="sr-only">{f('who')}</legend>
          {FLYERS.map((who) => (
            <label key={who} className="btn">
              <input
                type="radio"
                name="flyer"
                aria-label={f(who)}
                checked={who === flyer}
                onChange={() => {
                  onChoose(who);
                }}
              />
              <img src={portrait(who, scarf)} alt="" draggable={false} />
            </label>
          ))}
        </fieldset>
        <p className="fl-chip fl-tap" role="status">
          {f(ready ? 'start' : 'opening')}
        </p>
      </div>
    </div>
  );
}
