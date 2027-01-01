import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import type { Fog, MapShape } from '@/engine';
import { t } from '@/i18n';
import { MAP_LIMITS, centredShape, mapIssues } from '@/session';
import { useMapStore, useScreenStore, useSessionStore, useSoundStore } from '@/stores';
import { Art } from '../art';
import { BackButton } from '../components/BackButton';
import { Button } from '../components/Button';
import { useBack } from '../hooks/use-back';
import type { FlatView } from '../game/flat-view';
import { Contents } from '../maps/editor/Contents';
import {
  beginStroke,
  cancelStroke,
  change,
  endStroke,
  redo,
  stroke,
  tapPort,
  undo,
  type Doc,
} from '../maps/editor/doc';
import { NEW_MAP, useDocs } from '../maps/editor/drafts';
import { FogDialog } from '../maps/editor/FogDialog';
import { Grid, type Strokes, type Tool } from '../maps/editor/Grid';
import { Icon } from '../maps/editor/Pictures';
import { PreviewDialog } from '../maps/editor/PreviewDialog';
import { SaveDialog } from '../maps/editor/SaveDialog';
import { ShapesDialog } from '../maps/editor/ShapesDialog';
import { EMPTY, addPorts, sameShape, tightFor, type Stop } from '../maps/editor/shape';

const TOOLS: readonly Tool[] = ['land', 'ports', 'move'];
const LIMIT: Record<Stop, number> = {
  full: MAP_LIMITS.maxTiles,
  wide: MAP_LIMITS.maxSpan,
  manyPorts: MAP_LIMITS.maxPorts,
  closePorts: 0,
};

/** Draws the shape of a map (D-084). Terrain, numbers and the kinds of harbour are drawn anew for every game. */
export function MapEditorScreen() {
  const navigate = useScreenStore((s) => s.navigate);
  const play = useSoundStore((s) => s.play);
  const maps = useMapStore((s) => s.maps);
  const editing = useMapStore((s) => s.editing);
  const saveMap = useMapStore((s) => s.save);
  const player = useSessionStore((s) => s.playerName);
  const old = maps.find((m) => m.id === editing)?.map;
  const key = old?.id ?? NEW_MAP;
  const start: MapShape = old ?? EMPTY;

  const doc = useDocs((s) => s.docs[key]);
  const update = useDocs((s) => s.update);
  const drop = useDocs((s) => s.drop);
  const shape = doc?.shape ?? start;
  const draftFog = useDocs((s) => s.fogs[key]);
  const setFog = useDocs((s) => s.setFog);
  const fog: Fog | null = draftFog === undefined ? (old?.fog ?? null) : draftFog;
  const step = (change: (doc: Doc) => Doc) => {
    setSaid(null);
    update(key, start, change);
  };

  const [tool, setTool] = useState<Tool>('land');
  const [view, setView] = useState<FlatView | null>(null);
  const [open, setOpen] = useState<'shapes' | 'fog' | 'preview' | 'save' | null>(null);
  /** An answer to a button that could not do anything. */
  const [said, setSaid] = useState<string | null>(null);
  const [returned, setReturned] = useState(
    () => draftFog !== undefined || !sameShape(shape, start),
  );
  const free = useRef<HTMLDivElement>(null);

  const issues = useMemo(() => mapIssues(shape), [shape]);
  const tight = useMemo(() => (issues.length > 0 ? null : tightFor(shape.tiles)), [issues, shape]);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const z = e.key.toLowerCase();
    if (open !== null || !(e.ctrlKey || e.metaKey) || (z !== 'z' && z !== 'y')) return;
    e.preventDefault();
    step(z === 'y' || e.shiftKey ? redo : undo);
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => {
      onKey(e);
    };
    document.addEventListener('keydown', listen);
    return () => {
      document.removeEventListener('keydown', listen);
    };
  }, []);
  // The back button in the middle of a stroke must not leave it hanging.
  useEffect(
    () => () => {
      if (useDocs.getState().docs[key] !== undefined) update(key, EMPTY, endStroke);
    },
    [key, update],
  );

  const leave = () => {
    navigate('maps');
  };
  useBack(leave);

  const strokes: Strokes = {
    begin: (hex) => {
      setReturned(false);
      step((d) => beginStroke(d, hex));
    },
    extend: (hexes) => {
      update(key, start, (d) => stroke(d, hexes));
    },
    end: () => {
      play(doc?.stopped == null ? 'tap' : 'stop');
      update(key, start, endStroke);
    },
    cancel: () => {
      update(key, start, cancelStroke);
    },
  };
  const replace = (next: MapShape) => {
    setReturned(false);
    step((d) => change(d, next));
    setView(null);
    setOpen(null);
  };

  const issue = issues[0];
  const problem =
    issue === undefined
      ? undefined
      : t(`editor.issue.${issue}`, { min: MAP_LIMITS.minTiles, max: MAP_LIMITS.maxTiles });
  const stopped = doc?.stopped ?? null;
  const [message, mood] = ((): [string, 'hint' | 'warn'] => {
    if (said !== null) return [said, 'warn'];
    if (stopped !== null) return [t(`editor.stop.${stopped}`, { max: LIMIT[stopped] }), 'warn'];
    if (returned) return [t('editor.kept'), 'hint'];
    if (shape.tiles.length === 0 && tool !== 'move') return [t('editor.hint.empty'), 'hint'];
    if (tool !== 'land') return [t(`editor.hint.${tool}`), 'hint'];
    if (problem !== undefined) return [problem, 'warn'];
    if (tight !== null) return [t(`editor.tight.${tight.players}`, { n: tight.spots }), 'warn'];
    return [t('editor.hint.land'), 'hint'];
  })();

  const save = (name: string, tags: string[]) => {
    saveMap(
      {
        name,
        tags,
        author: old?.author ?? player.trim().slice(0, 80),
        ...centredShape(shape),
        ...(fog === null ? {} : { fog }),
        ...(old?.supplies === undefined ? {} : { supplies: old.supplies }),
      },
      old?.id,
    );
    drop(key);
    navigate('maps');
  };

  return (
    <main className="ed" data-testid="map-editor">
      <Grid
        shape={shape}
        tool={tool}
        fog={fog}
        view={view}
        onView={setView}
        free={free}
        strokes={strokes}
        onPort={(edge) => {
          setReturned(false);
          play('tap');
          step((d) => tapPort(d, edge));
        }}
      />
      <div className="ed-controls ui-scale">
        <div className="ed-top">
          <BackButton label={t('editor.back')} className="ed-back" onClick={leave} />
          <h1 className="ribbon ed-title">
            <span className="truncate">{old?.name ?? t('editor.new')}</span>
          </h1>
          <div className="pill ed-count" data-testid="tile-count">
            <Art name="tiles" size={22} />
            <span aria-hidden="true">
              {shape.tiles.length}
              <small>/{MAP_LIMITS.maxTiles}</small>
            </span>
            <span className="sr-only">
              {t('editor.tiles', { n: shape.tiles.length, max: MAP_LIMITS.maxTiles })}
            </span>
            <Art name="harbour" size={20} />
            <span aria-hidden="true">{shape.ports.length}</span>
            <span className="sr-only">{t('editor.portCount', { n: shape.ports.length })}</span>
          </div>
          <div className="ed-steps">
            <Button
              className="ed-icon"
              aria-label={t('editor.undo')}
              disabledReason={(doc?.past.length ?? 0) === 0 ? '' : undefined}
              onUnavailable={() => undefined}
              onClick={() => {
                setReturned(false);
                step(undo);
              }}
            >
              <Icon name="undo" size={24} />
            </Button>
            <Button
              className="ed-icon"
              aria-label={t('editor.redo')}
              disabledReason={(doc?.future.length ?? 0) === 0 ? '' : undefined}
              onUnavailable={() => undefined}
              onClick={() => {
                step(redo);
              }}
            >
              <Icon name="undo" size={24} flip />
            </Button>
          </div>
          <div className="ed-save-button">
            <Button
              variant="primary"
              disabledReason={problem}
              onUnavailable={setSaid}
              onClick={() => {
                setOpen('save');
              }}
            >
              {t('editor.save')}
            </Button>
          </div>
        </div>

        <div className="ed-tools" role="group" aria-label={t('editor.tools')}>
          {TOOLS.map((name) => (
            <button
              key={name}
              type="button"
              className="btn btn-round ed-tool"
              aria-pressed={tool === name}
              onClick={() => {
                setSaid(null);
                setTool(name);
              }}
            >
              {name === 'ports' ? <Art name="harbour" size={26} /> : <Icon name={name} size={26} />}
              {t(`editor.${name}`)}
            </button>
          ))}
        </div>
        <div ref={free} className="ed-free" />
        <div className="ed-side">
          <Button
            round
            onClick={() => {
              setOpen('shapes');
            }}
          >
            <Art name="tiles" size={26} />
            {t('editor.shapes')}
          </Button>
          <Button
            round
            aria-pressed={fog !== null}
            onClick={() => {
              setOpen('fog');
            }}
          >
            <Icon name="fog" size={26} />
            {t('editor.fog')}
          </Button>
          <Button
            round
            onClick={() => {
              setView(null);
            }}
          >
            <Art name="recentre" size={24} />
            {t('editor.fit')}
          </Button>
          <Button
            round
            disabledReason={problem}
            onUnavailable={setSaid}
            onClick={() => {
              setOpen('preview');
            }}
          >
            <Icon name="eye" size={26} />
            {t('editor.preview')}
          </Button>
        </div>

        <div className="ed-foot">
          <div className="bubble ed-bar">
            <Contents tiles={shape.tiles.length} />
            <p role="status" className="ed-message" data-mood={mood} data-testid="editor-message">
              {message}
            </p>
            {returned ? (
              <Button
                onClick={() => {
                  setFog(key, old?.fog ?? null);
                  replace(start);
                }}
              >
                {t('editor.startOver')}
              </Button>
            ) : tool === 'ports' && shape.tiles.length > 0 ? (
              <Button
                onClick={() => {
                  const more = addPorts(shape);
                  if (sameShape(more, shape)) setSaid(t('editor.stop.enoughPorts'));
                  else step((d) => change(d, more));
                }}
              >
                {t('editor.addPorts')}
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {open === 'shapes' ? (
        <ShapesDialog
          onPick={replace}
          onClose={() => {
            setOpen(null);
          }}
        />
      ) : null}
      {open === 'fog' ? (
        <FogDialog
          fog={fog}
          onChange={(next) => {
            setReturned(false);
            setFog(key, next);
          }}
          onClose={() => {
            setOpen(null);
          }}
        />
      ) : null}
      {open === 'preview' ? (
        <PreviewDialog
          fog={fog}
          shape={centredShape(shape)}
          onClose={() => {
            setOpen(null);
          }}
        />
      ) : null}
      {open === 'save' ? (
        <SaveDialog
          name={old?.name ?? freeName(maps.map((m) => m.map.name))}
          tags={old?.tags ?? []}
          known={maps.flatMap((m) => m.map.tags)}
          onSave={save}
          onClose={() => {
            setOpen(null);
          }}
        />
      ) : null}
    </main>
  );
}

/** "My map 3" when there are two maps, or the next number that no map has. */
function freeName(names: readonly string[]): string {
  let n = names.length + 1;
  while (names.includes(t('editor.save.default', { n }))) n += 1;
  return t('editor.save.default', { n });
}
