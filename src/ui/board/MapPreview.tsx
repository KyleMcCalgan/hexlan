import { useEffect, useMemo, useRef, useState } from 'react';
import type { BoardScene } from '@/board3d';
import type { Fog, MapShape } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { Board } from '../game/Board';
import { boardData } from '../game/board-data';
import { parseHex } from '../game/board-geometry';
import { watchContext } from '../game/watch-context';
import { previewView } from './preview-view';
import { robberAt } from './sea';

const nothing = () => undefined;

/**
 * An example of the finished board for a drawn shape: another seed, another draw. It fills its parent.
 * For looking only: fingers and mouse move, turn and zoom it as in a game.
 */
export function MapPreview({
  shape,
  seed,
  fog = null,
}: {
  shape: MapShape;
  seed: string;
  fog?: Fog | null;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<BoardScene | null>(null);
  const [flat, setFlat] = useState(false);
  const [shown, setShown] = useState<object | null>(null);
  const [moved, setMoved] = useState(false);
  const land = JSON.stringify([shape, fog]);
  const view = useMemo(() => {
    const [drawn, hides] = JSON.parse(land) as [MapShape, Fog | null];
    return previewView(drawn, seed, hides);
  }, [land, seed]);

  // One scene for as long as the preview is open: phones allow only a few graphics contexts.
  useEffect(() => {
    const host = surface.current;
    if (host === null || flat) return;
    const canvas = document.createElement('canvas');
    host.prepend(canvas);
    let made: BoardScene | null = null;
    let over = false;
    const stopped = () => over;
    const fail = () => {
      if (!stopped()) setFlat(true);
    };
    const unwatch = watchContext(canvas, fail);
    const observer = new ResizeObserver(() => made?.resize());
    import('@/board3d')
      .then(({ BoardScene }) => {
        if (stopped()) return;
        made = new BoardScene(canvas, { background: null, surface: host });
        made.cameraRig.onMoved = () => {
          setMoved(true);
        };
        made.start();
        observer.observe(host);
        setScene(made);
      })
      .catch(fail);
    return () => {
      over = true;
      observer.disconnect();
      unwatch();
      made?.dispose();
      canvas.remove();
      setScene(null);
    };
  }, [flat]);

  useEffect(() => {
    if (scene === null || view === null) return;
    let over = false;
    const stopped = () => over;
    const show = async () => {
      const { bundledModel } = await import('@/board3d');
      await document.fonts.ready;
      if (stopped()) return;
      await scene.setBoard(boardData(view), bundledModel);
      if (stopped()) return;
      await scene.setRobber(parseHex(robberAt(view) ?? ''));
      await scene.setPirate(parseHex(view.pirateHex ?? ''));
      if (!stopped()) {
        setMoved(scene.cameraRig.moved);
        setShown(view);
      }
    };
    show().catch(() => {
      if (!stopped()) setFlat(true);
    });
    return () => {
      over = true;
    };
  }, [scene, view]);

  return (
    <div
      className="relative h-full w-full"
      data-testid="map-preview"
      data-seed={seed}
      data-tiles={shape.tiles.length}
      data-renderer={flat ? 'flat' : '3d'}
      data-ready={view !== null && (flat || shown === view)}
    >
      {flat ? (
        <div className="absolute inset-1">
          {view === null ? null : (
            <Board view={view} targets={[]} chosen={null} lit={[]} alarm={false} onPick={nothing} />
          )}
        </div>
      ) : (
        <>
          <div
            ref={surface}
            role="img"
            aria-label={t('board.diagramLabel', { n: shape.tiles.length })}
            className="board-surface"
            hidden={view === null}
          />
          {moved && view !== null ? (
            <button
              type="button"
              aria-label={t('board.resetView')}
              className="btn absolute right-1 bottom-1 rounded-full p-0"
              onClick={() => {
                scene?.resetCamera();
                setMoved(false);
              }}
            >
              <Art name="recentre" size={24} />
            </button>
          ) : null}
        </>
      )}
    </div>
  );
}
