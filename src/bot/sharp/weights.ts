// Every number the sharp opponent weighs with: what one unit of each thing is worth. Tuned by simulation.
export const SHARP_WEIGHTS = {
  /** A victory point, hidden and expected ones included. */
  point: 126,
  /** An expected card of each resource per roll. */
  brick: 111,
  lumber: 136,
  wool: 129,
  grain: 135,
  ore: 142,
  /** Each resource the seat gets at all, up to 3 ways in 36 of it. */
  variety: 9.89,
  /** Better bank and harbour rates, times the income they apply to. */
  harbour: 16.6,
  /** Income of the places a house could stand on now, after 1 road and after 2. */
  reach0: 50.6,
  reach1: 26.2,
  reach2: 12.1,
  /** Length of the longest road, up to what holds the award safely. */
  road: 3.2,
  /** Knights played, up to what holds the army safely. */
  army: 13,
  /** A knight in hand (or expected from a card bought). */
  knight: 16.7,
  /** Any other development card in hand, victory points apart. */
  card: 27.2,
  /** A card in hand, up to the discard limit. */
  hand: 3.56,
  /** A card beyond the discard limit. */
  over: -6.75,
  /** How near the hand is to a city, a house, a road, a development card (trades counted), 0 to 1, squared. */
  nearCity: 24.1,
  nearHouse: 30.4,
  nearRoad: 4.03,
  nearCard: 13.9,
  /** How much the other player's value counts against the own one. */
  harm: 0.578,
  /** Added to `harm` as the other player gets near winning. */
  harmNear: 0.542,
  /** Income of what is built together: brick with lumber, grain with ore, and the three of a development card. */
  pairRoad: 23.2,
  pairCity: 43.4,
  pairCard: 18.9,
  /** A house that can still become a city. */
  upgrade: 4.51,
  /** A place for a house within one road, up to three. */
  spots: 3.45,
  /** Road longer than any other, up to 2. */
  roadLead: 2.61,
  /** A knight in hand while the robber stands on an own tile. */
  rescue: 12.1,
  /** How soon a city, a house (roads to it included) and a development card can be paid. */
  soonCity: 20,
  soonHouse: 20,
  soonCard: 8,
  /** Added as the points come near the target (with the square of the share reached). */
  lateIncome: -40,
  lateCard: 1,
  lateDev: 10,
  lateArmy: 5,
  lateRoad: 1,
  /** The opening: how much the value counts, and each way in 36 to get a card, and each resource reached. */
  openValue: 0.4,
  openPips: 8,
  openVariety: 20,
  /** A card is only played when that is better than keeping it by this much. */
  keepCard: 8.53,
  keepKnight: 1.5,
};

export type Weights = typeof SHARP_WEIGHTS;
