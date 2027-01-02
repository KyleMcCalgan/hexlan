import type { ReactNode } from 'react';
import { t } from '@/i18n';
import { createGame, presetConfig } from '@/session';
import type { ArtName } from '../art';
import { Diagram, Example } from './Diagram';
import { Scans } from './Phones';
import {
  Cards,
  Chances,
  Costs,
  Discards,
  Lands,
  Options,
  Pieces,
  Points,
  SetupOrder,
  Styles,
} from './Tables';
import { POSITIONS, type Position } from './diagrams';
import { Items, Lead, P, Part, h } from './text';

export const CHAPTERS = [
  'quick',
  'goal',
  'island',
  'setup',
  'turn',
  'production',
  'building',
  'road',
  'trade',
  'robber',
  'cards',
  'army',
  'winning',
  'two',
  'options',
  'seas',
  'ships',
  'pirate',
  'seasTwo',
  'computer',
  'connect',
  'trouble',
  'hosting',
  'install',
] as const;
export type ChapterId = (typeof CHAPTERS)[number];

/** The rules are numbered, as in any rulebook; the rest is not. */
const RULES = CHAPTERS.slice(1, 19);
export const PARTS = [
  { id: 'start', chapters: CHAPTERS.slice(0, 1) },
  { id: 'rules', chapters: RULES.slice(0, 14) },
  { id: 'seas', chapters: RULES.slice(14) },
  { id: 'help', chapters: CHAPTERS.slice(19) },
] as const;

export function chapterNumber(id: ChapterId): number | null {
  const at = RULES.indexOf(id);
  return at < 0 ? null : at + 1;
}

export const CHAPTER_ART: Record<ChapterId, ArtName | null> = {
  quick: 'star',
  goal: 'laurel',
  island: 'tiles',
  setup: 'settlement',
  turn: 'dice',
  production: 'grain',
  building: 'build',
  road: 'road',
  trade: 'harbour',
  robber: 'robber',
  cards: 'cards',
  army: 'knight',
  winning: 'trophy',
  two: 'hand',
  options: 'list',
  seas: 'gold',
  ships: 'ship',
  pirate: 'pirate',
  seasTwo: 'hand',
  computer: null,
  connect: null,
  trouble: null,
  hosting: null,
  install: null,
};

/** The beginner island, which is the same for everybody. */
function beginnerIsland(): Position {
  const { board, robberHex } = createGame(presetConfig('beginner', 4), 'rulebook', [
    { id: 's0', name: '', colour: 'c1' },
    { id: 's1', name: '', colour: 'c2' },
    { id: 's2', name: '', colour: 'c3' },
    { id: 's3', name: '', colour: 'c4' },
  ]);
  return {
    hexes: Object.fromEntries(
      Object.entries(board.hexes).map(([id, { terrain, token }]) => [id, [terrain, token]]),
    ),
    harbours: board.harbours,
    robber: robberHex ?? '',
  };
}

const PAGES: Record<ChapterId, () => ReactNode> = {
  quick: () => (
    <>
      <Lead k="quick.lead" />
      <Part title="quick.turn">
        <Items steps keys={['quick.turn1', 'quick.turn2', 'quick.turn3']} />
      </Part>
      <Part title="quick.seven">
        <Items keys={['quick.seven1', 'quick.seven2']} />
      </Part>
      <Part title="quick.costs">
        <Costs />
      </Part>
      <Part title="quick.points">
        <Points />
      </Part>
      <Part title="quick.remember">
        <Items keys={['quick.remember1', 'quick.remember2', 'quick.remember3']} />
      </Part>
    </>
  ),
  goal: () => (
    <>
      <Lead k="goal.lead" />
      <Part title="goal.target">
        <P k="goal.target1" />
      </Part>
      <Part title="goal.sources">
        <Points />
        <P k="goal.sources1" />
      </Part>
      <Part title="goal.pieces">
        <Pieces />
        <P k="goal.pieces1" />
        <P k="goal.pieces2" />
      </Part>
    </>
  ),
  island: () => (
    <>
      <Lead k="island.lead" />
      <figure className="help-figure help-figure-wide">
        <Diagram position={beginnerIsland()} label={h('island.picture')} />
        <figcaption>{t('lobby.map.beginner')}</figcaption>
      </figure>
      <Part title="island.land">
        <P k="island.land1" />
        <Lands />
      </Part>
      <Part title="island.numbers">
        <P k="island.numbers1" />
        <P k="island.numbers2" />
        <Chances />
      </Part>
      <Part title="island.harbours">
        <P k="island.harbours1" />
      </Part>
      <Part title="island.other">
        <P k="island.other1" />
      </Part>
    </>
  ),
  setup: () => (
    <>
      <Lead k="setup.lead" />
      <Part title="setup.order">
        <Items steps keys={['setup.order1', 'setup.order2', 'setup.order3', 'setup.order4']} />
        <SetupOrder />
      </Part>
      <Part title="setup.where">
        <P k="setup.where1" />
        <P k="setup.where2" />
      </Part>
      <Part title="setup.cards">
        <P k="setup.cards1" />
        <Example position={POSITIONS.setup} text={h('setup.picture')} />
        <P k="setup.fixed" />
      </Part>
    </>
  ),
  turn: () => (
    <>
      <Lead k="turn.lead" />
      <Part title="turn.roll">
        <P k="turn.roll1" />
        <P k="turn.roll2" />
      </Part>
      <Part title="turn.main">
        <P k="turn.main1" />
        <P k="turn.main2" />
      </Part>
      <Part title="turn.end">
        <P k="turn.end1" />
      </Part>
      <Part title="turn.timer">
        <P k="turn.timer1" />
        <P k="turn.timer2" />
      </Part>
    </>
  ),
  production: () => (
    <>
      <Lead k="production.lead" />
      <Items
        keys={['production.rule1', 'production.rule2', 'production.rule3', 'production.rule4']}
      />
      <Example position={POSITIONS.production} text={h('production.picture')} />
      <Part title="production.short">
        <P k="production.short1" />
        <Items keys={['production.short2', 'production.short3']} />
        <P k="production.short4" />
      </Part>
    </>
  ),
  building: () => (
    <>
      <Lead k="building.lead" />
      <Part title="building.costs">
        <Costs />
      </Part>
      <Part title="building.roads">
        <P k="building.roads1" />
        <P k="building.roads2" />
        <Example position={POSITIONS.blocked} text={h('building.roadsPicture')} />
      </Part>
      <Part title="building.settlements">
        <P k="building.settlements1" />
        <P k="building.settlements2" />
        <Example position={POSITIONS.distance} text={h('building.settlementsPicture')} />
      </Part>
      <Part title="building.cities">
        <P k="building.cities1" />
      </Part>
      <Part title="building.limits">
        <P k="building.limits1" />
        <P k="building.app" />
      </Part>
    </>
  ),
  road: () => (
    <>
      <Lead k="road.lead" />
      <Part title="road.count">
        <P k="road.count1" />
        <P k="road.count2" />
        <Example position={POSITIONS.longest} text={h('road.picture')} />
      </Part>
      <Part title="road.cut">
        <P k="road.cut1" />
        <Example position={POSITIONS.cut} text={h('road.cutPicture')} />
      </Part>
      <Part title="road.change">
        <P k="road.change1" />
        <P k="road.change2" />
        <P k="road.change3" />
      </Part>
    </>
  ),
  trade: () => (
    <>
      <Lead k="trade.lead" />
      <Part title="trade.players">
        <Items
          keys={[
            'trade.players1',
            'trade.players2',
            'trade.players3',
            'trade.players4',
            'trade.players5',
          ]}
        />
      </Part>
      <Part title="trade.bank">
        <P k="trade.bank1" />
      </Part>
      <Part title="trade.harbours">
        <P k="trade.harbours1" />
        <Items keys={['trade.harbours2', 'trade.harbours3']} />
        <P k="trade.harbours4" />
        <Example position={POSITIONS.harbour} text={h('trade.picture')} />
      </Part>
    </>
  ),
  robber: () => (
    <>
      <Lead k="robber.lead" />
      <Part title="robber.discard">
        <P k="robber.discard1" />
        <P k="robber.discard2" />
        <Discards />
      </Part>
      <Part title="robber.move">
        <P k="robber.move1" />
      </Part>
      <Part title="robber.steal">
        <P k="robber.steal1" />
        <P k="robber.steal2" />
        <Example position={POSITIONS.robber} text={h('robber.picture')} />
      </Part>
      <Part title="robber.knight">
        <P k="robber.knight1" />
      </Part>
      <Part title="robber.friendly">
        <P k="robber.friendly1" />
      </Part>
    </>
  ),
  cards: () => (
    <>
      <Lead k="cards.lead" />
      <Part title="cards.rules">
        <Items
          keys={['cards.rules1', 'cards.rules2', 'cards.rules3', 'cards.rules4', 'cards.rules5']}
        />
      </Part>
      <Part title="cards.each">
        <Cards />
      </Part>
    </>
  ),
  army: () => (
    <>
      <Lead k="army.lead" />
      <Items keys={['army.rule1', 'army.rule2', 'army.rule3']} />
    </>
  ),
  winning: () => (
    <>
      <Lead k="winning.lead" />
      <Items keys={['winning.rule1', 'winning.rule2', 'winning.rule3']} />
      <P k="winning.after" />
    </>
  ),
  two: () => (
    <>
      <Lead k="two.lead" />
      <Items keys={['two.target', 'two.safe', 'two.time', 'two.trade']} />
      <Part title="two.plan">
        <P k="two.plan1" />
      </Part>
    </>
  ),
  options: () => (
    <>
      <Lead k="options.lead" />
      <Part title="options.styles">
        <P k="options.styles1" />
        <Styles />
      </Part>
      <Part title="options.rules">
        <Options />
        <P k="options.rules1" />
      </Part>
      <Part title="options.more">
        <Items
          keys={[
            'options.board',
            'options.fog',
            'options.order',
            'options.start',
            'options.timer',
            'options.trade',
            'options.friendly',
          ]}
        />
      </Part>
    </>
  ),
  seas: () => (
    <>
      <Lead k="seas.lead" />
      <Part title="seas.start">
        <P k="seas.start1" />
      </Part>
      <Part title="seas.islands">
        <P k="seas.islands1" />
        <P k="seas.islands2" />
      </Part>
      <Part title="seas.gold">
        <P k="seas.gold1" />
        <P k="seas.gold2" />
      </Part>
      <Part title="seas.more">
        <Items keys={['seas.more1', 'seas.more2', 'seas.more3']} />
      </Part>
    </>
  ),
  ships: () => (
    <>
      <Lead k="ships.lead" />
      <Part title="ships.build">
        <Items
          keys={['ships.build1', 'ships.build2', 'ships.build3', 'ships.build4', 'ships.build5']}
        />
        <Example position={POSITIONS.ships} text={h('ships.picture')} />
      </Part>
      <Part title="ships.land">
        <P k="ships.land1" />
      </Part>
      <Part title="ships.move">
        <P k="ships.move1" />
        <Items keys={['ships.move2', 'ships.move3']} />
      </Part>
      <Part title="ships.route">
        <P k="ships.route1" />
      </Part>
    </>
  ),
  pirate: () => (
    <>
      <Lead k="pirate.lead" />
      <Part title="pirate.where">
        <P k="pirate.where1" />
      </Part>
      <Part title="pirate.steal">
        <P k="pirate.steal1" />
      </Part>
      <Part title="pirate.block">
        <P k="pirate.block1" />
        <Example position={POSITIONS.pirate} text={h('pirate.picture')} />
      </Part>
    </>
  ),
  seasTwo: () => (
    <>
      <Lead k="seasTwo.lead" />
      <Part title="seasTwo.neutral">
        <P k="seasTwo.neutral1" />
        <Items keys={['seasTwo.neutral2', 'seasTwo.neutral3']} />
        <P k="seasTwo.neutral4" />
      </Part>
      <Part title="seasTwo.rolls">
        <P k="seasTwo.rolls1" />
      </Part>
      <Part title="seasTwo.tokens">
        <Items keys={['seasTwo.tokens1', 'seasTwo.tokens2', 'seasTwo.tokens3']} />
      </Part>
      <Part title="seasTwo.spend">
        <P k="seasTwo.spend1" />
        <Items keys={['seasTwo.spend2', 'seasTwo.spend3']} />
        <P k="seasTwo.spend4" />
      </Part>
    </>
  ),
  computer: () => (
    <>
      <Lead k="computer.lead" />
      <Part title="computer.who">
        <Items keys={['computer.relaxed', 'computer.sharp', 'computer.simple']} />
      </Part>
      <Part title="computer.differs">
        <Items keys={['computer.differs1', 'computer.differs2', 'computer.differs3']} />
      </Part>
      <Part title="computer.daily">
        <P k="computer.daily1" />
        <P k="computer.daily2" />
      </Part>
      <Part title="computer.fair">
        <P k="computer.fair1" />
      </Part>
    </>
  ),
  connect: () => (
    <>
      <Lead k="connect.lead" />
      <Part title="connect.network">
        <Items keys={['connect.network1', 'connect.network2']} />
        <P k="connect.network3" />
      </Part>
      <Part title="connect.add">
        <Scans />
        <Items steps keys={['connect.step1', 'connect.step2', 'connect.step3', 'connect.step4']} />
        <P k="connect.camera" />
      </Part>
      <Part title="connect.text">
        <P k="connect.text1" />
      </Part>
      <p className="menu-notice text-sm">{h('connect.honest')}</p>
    </>
  ),
  trouble: () => (
    <>
      <Part title="trouble.scan">
        <Items keys={['trouble.scan1', 'trouble.scan2', 'trouble.scan3']} />
      </Part>
      <Part title="trouble.join">
        <Items keys={['trouble.join1', 'trouble.join2', 'trouble.join3', 'trouble.join4']} />
      </Part>
      <Part title="trouble.version">
        <P k="trouble.version1" />
      </Part>
      <Part title="trouble.lost">
        <Items steps keys={['trouble.lost1', 'trouble.lost2', 'trouble.lost3']} />
      </Part>
      <Part title="trouble.host">
        <P k="trouble.host1" />
      </Part>
    </>
  ),
  hosting: () => (
    <>
      <Lead k="hosting.lead" />
      <Items
        keys={[
          'hosting.tip1',
          'hosting.tip2',
          'hosting.tip3',
          'hosting.tip4',
          'hosting.tip5',
          'hosting.tip6',
        ]}
      />
    </>
  ),
  install: () => (
    <>
      <Lead k="install.lead" />
      <Part title="install.ios">
        <P k="install.ios1" />
        <p>{t('install.steps')}</p>
      </Part>
      <Part title="install.android">
        <P k="install.android1" />
        <P k="install.android2" />
      </Part>
      <Part title="install.offline">
        <P k="install.offline1" />
      </Part>
      <Part title="install.data">
        <P k="install.data1" />
        <P k="install.data2" />
      </Part>
    </>
  ),
};

export function ChapterText({ id }: { id: ChapterId }) {
  return PAGES[id]();
}
