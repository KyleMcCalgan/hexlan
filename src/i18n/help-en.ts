/**
 * The rulebook (D-099): long text that is loaded with its page and not at the start, so it has a catalogue of its own.
 * `**words**` are printed bold. `{markers}` are filled from src/ui/help/facts.ts: numbers come from the engine and the
 * names of buttons from the main catalogue, so neither can drift. All in our own words (legal-and-ip.md).
 */
export const helpEn = {
  contents: 'Contents',
  intro:
    'The complete rules of {app}, and help with connecting phones. New to the game? The quick rules are enough to start.',
  backToGame: 'Back to the game',
  yourMove: 'The game is waiting for you.',
  yours: 'In your game',
  next: 'Next: {title}',
  'part.start': 'Start here',
  'part.rules': 'The rules',
  'part.seas': 'Seas',
  'part.help': 'Phones and app',

  // Quick rules
  'quick.title': 'Quick rules',
  'quick.lead':
    'Build settlements and cities on the island, collect what the land produces, and be the first to reach **{target} points** on your own turn. With two players it is **{targetTwo} points**.',
  'quick.turn': 'A turn at a glance',
  'quick.turn1':
    '**Roll the dice.** Every tile with that number gives cards to the players beside it.',
  'quick.turn2':
    '**Trade, build and play.** Do as much as you like, in any order. Only one development card may be played in a turn.',
  'quick.turn3': '**End your turn.** The next player rolls.',
  'quick.seven': 'When a 7 is rolled',
  'quick.seven1':
    'Nobody receives cards. Whoever holds more than {safe} cards ({safeTwo} with two players) gives half of them back.',
  'quick.seven2':
    'The player who rolled moves the Robber to another tile and takes one card from a player there. That tile gives nothing while the Robber stands on it.',
  'quick.costs': 'What things cost',
  'quick.points': 'What gives points',
  'quick.remember': 'Easy to forget',
  'quick.remember1': 'Two settlements or cities may never stand on neighbouring corners.',
  'quick.remember2': 'A development card may not be played in the turn in which it was bought.',
  'quick.remember3': 'You can only win during your own turn.',

  'col.piece': 'What',
  'col.cost': 'Cost',
  'col.points': 'Points',
  'col.each': 'Each player',
  'col.land': 'Land',
  'col.gives': 'Gives',
  'col.tiles': 'Tiles',
  'col.number': 'Number',
  'col.ways': 'Rolls in 36',
  'col.chance': 'Chance',
  'col.cards': 'Cards held',
  'col.option': 'Option',
  'col.standard': 'Standard',
  'col.two': 'Two players',
  'col.range': 'Range',
  'points.one': '1 point',
  'points.many': '{n} points',
  'points.none': 'None',

  // 1 The goal
  'goal.title': 'The goal of the game',
  'goal.lead':
    'Each player settles the same island. The first player who has enough points **during their own turn** wins, and the game ends at once.',
  'goal.target': 'Points to win',
  'goal.target1':
    'A standard game is played to **{target} points**. A game for two is played to **{targetTwo} points**. The host can choose another number before the game starts.',
  'goal.sources': 'Where points come from',
  'goal.sources1':
    'A city replaces a settlement, so upgrading adds one point. The two awards can change hands during the game, and their points move with them.',
  'goal.pieces': 'What the game contains',
  'goal.pieces1':
    'Each player has {roads} roads, {settlements} settlements and {cities} cities. When a kind is used up, that player cannot build more of it.',
  'goal.pieces2':
    'The bank holds {bank} cards of each of the five resources, and a shuffled deck of {deck} development cards.',

  // 2 The island
  'island.title': 'The island',
  'island.lead':
    'The standard island has {tiles} tiles, surrounded by sea. Settlements and cities stand on the **corners** of tiles, roads lie on the **edges** between them.',
  'island.picture':
    'An island with {tiles} tiles, number tokens on all of them except the desert, and {harbours} harbours around the coast.',
  'island.land': 'Land and resources',
  'island.land1':
    'Each kind of land produces one resource. The desert produces nothing, and the Robber starts there.',
  'island.numbers': 'Number tokens',
  'island.numbers1':
    'Every tile except the desert has a number. When that number is rolled, the tile produces. The dots under a number show how often it comes up: the more dots, the better. No tile has a 7.',
  'island.numbers2':
    '**6 and 8 are the best numbers and are printed in red.** They never lie next to each other.',
  'island.harbours': 'Harbours',
  'island.harbours1':
    '{harbours} harbours lie on the coast. {portsAny} of them trade any resource, and there is one for each of the five resources. See "{trade}".',
  'island.other': 'Other islands',
  'island.other1':
    'On the random island, the land, the numbers and the kinds of harbour are new in every game. The beginner island is always the same. The host can also choose a map that somebody has drawn; it may have another shape and other amounts of everything.',

  // 3 Setup
  'setup.title': 'Setting up',
  'setup.lead':
    'Before the first roll, everybody places two settlements and two roads without paying for them.',
  'setup.order': 'The order',
  'setup.order1':
    'The players are put in a random order, unless the host has chosen the order of the lobby.',
  'setup.order2':
    '**First round:** in that order, each player places one settlement and one road beside it.',
  'setup.order3':
    '**Second round:** in the reverse order, each player places another settlement and another road. The last player of the first round is therefore the first of the second.',
  'setup.order4': 'Then the first player takes the first normal turn.',
  'setup.orderPicture':
    'Order for four players. First round: 1, 2, 3, 4. Second round: 4, 3, 2, 1.',
  'setup.round1': 'First round',
  'setup.round2': 'Second round',
  'setup.where': 'Where you may place',
  'setup.where1':
    'A settlement may go on any free corner that has no settlement or city on a neighbouring corner. It does not have to be near your first one.',
  'setup.where2': 'The road must touch the settlement you have just placed.',
  'setup.cards': 'The first cards',
  'setup.cards1':
    'Your **second** settlement brings your first cards: one for each tile it touches. The desert gives nothing.',
  'setup.picture':
    'A second settlement on a corner between forest, hills and fields. Its player receives 1 lumber, 1 brick and 1 grain.',
  'setup.fixed':
    'If the host has chosen a fixed hand, everybody starts with the same cards instead, and the second settlement brings none.',

  // 4 Turn
  'turn.title': 'Your turn',
  'turn.lead': 'A turn has three parts, always in this order.',
  'turn.roll': 'Roll the dice',
  'turn.roll1':
    'Every turn starts with a roll. Before it, you may only do one thing: play a Knight that you did not buy this turn.',
  'turn.roll2':
    'On any total except 7, the tiles with that number produce for everybody, not only for you. On a 7, the Robber moves.',
  'turn.main': 'Trade, build and play',
  'turn.main1':
    'After the roll you may trade, build, buy development cards and play one of them. There is no fixed order, and you may trade again after building.',
  'turn.main2':
    'You may do each of these as often as you can pay for it. The one limit is **one development card played in a turn**, and a Knight played before the roll counts.',
  'turn.end': 'End the turn',
  'turn.end1':
    'Tap "{uiEnd}". An offer that is still open is withdrawn, and the next player rolls.',
  'turn.timer': 'The turn timer',
  'turn.timer1':
    'With the timer on, you have {rollSeconds} seconds to roll and {turnSeconds} seconds for the rest of the turn ({turnSecondsTwo} with two players). Each piece you build gives {bonus} seconds back, but never more than the full time.',
  'turn.timer2':
    'When the time is up, the game goes on by itself. It rolls the dice or ends the turn. If something has to be chosen first, such as cards to discard or a place for the Robber, it chooses at random.',

  // 5 Production
  'production.title': 'Production',
  'production.lead':
    'The dice decide which tiles produce. Every tile with the rolled number gives its resource to each settlement and city on its corners.',
  'production.rule1': 'A **settlement** receives **1 card** from the tile.',
  'production.rule2': 'A **city** receives **2 cards** from the tile.',
  'production.rule3': 'A tile with the Robber on it gives nothing.',
  'production.rule4':
    'Everybody receives cards on every roll, whoever rolled. Someone with several buildings on one tile receives cards for each of them.',
  'production.picture':
    'Fields with an 8. An 8 is rolled: the settlement on its upper corner receives 1 grain, the city on its lower corner receives 2 grain.',
  'production.short': 'When the bank runs short',
  'production.short1':
    'The bank has {bank} cards of each resource. If it cannot pay everybody all they are owed of one resource from a roll:',
  'production.short2': 'and only one player is owed that resource, they take what is left;',
  'production.short3': 'and two or more players are owed it, none of them receives any.',
  'production.short4': 'The other resources of the same roll are paid as usual.',

  // 6 Building
  'building.title': 'Building',
  'building.lead':
    'You build on your own turn, after the roll, and pay with cards from your hand. They go back to the bank.',
  'building.costs': 'Costs',
  'building.roads': 'Roads',
  'building.roads1':
    'A road goes on a free edge that touches one of your own roads, settlements or cities. There is room for one road on each edge. Edges on the coast are allowed.',
  'building.roads2':
    'You may not continue a road through a corner on which another player has a settlement or city.',
  'building.roadsPicture':
    'The blue road reaches a corner with a red settlement. Blue may not build on the two edges behind it, but may branch off at the corner before.',
  'building.settlements': 'Settlements',
  'building.settlements1': 'A settlement goes on a free corner that one of your own roads touches.',
  'building.settlements2':
    '**The distance rule:** all neighbouring corners must be empty. It does not matter whose settlement or city stands there.',
  'building.settlementsPicture':
    'A settlement in the middle. The three corners next to it are not allowed. The corner two edges away, at the end of the road, is allowed.',
  'building.cities': 'Cities',
  'building.cities1':
    'A city is an upgrade: it replaces one of your own settlements. It brings 2 points instead of 1, and 2 cards instead of 1 whenever its tiles produce. You get the settlement piece back and can build with it again.',
  'building.limits': 'Limits',
  'building.limits1':
    'You have {roads} roads, {settlements} settlements and {cities} cities. If all your settlements are on the island, upgrade one before you build another. Pieces cannot be moved or taken back.',
  'building.app':
    'In the app, the board marks every spot where you may build with the cards you hold. Tap a mark, then confirm.',

  // 7 Longest Road
  'road.title': 'Longest Road',
  'road.lead':
    'The first player with an unbroken road of at least **{roadMin} pieces** receives Longest Road, worth **{award} points**.',
  'road.count': 'How the length is counted',
  'road.count1':
    'Count the longest single way along your own roads without using a road twice. Branches do not add up. A closed loop counts in full.',
  'road.count2': 'Your own settlements and cities do not interrupt your road.',
  'road.picture':
    'Six blue roads: a chain of five around a tile, numbered 1 to 5, and one branch. The length is 5.',
  'road.cut': 'Interrupting a road',
  'road.cut1':
    'A settlement or city of another player on a corner of your road cuts it in two at that corner. Only the longer part counts.',
  'road.cutPicture':
    'The same six roads with a red settlement on a corner between the third and the fourth road. The longest part is now 3.',
  'road.change': 'Taking the award',
  'road.change1':
    'Another player takes the award only with a road that is **longer**. A tie is not enough.',
  'road.change2':
    'If the road of the holder is cut, the lengths are compared again. The holder keeps the award while nobody has a longer road and their own still has {roadMin} pieces.',
  'road.change3':
    'Otherwise it goes to the player with the longest road of at least {roadMin} pieces. If several others tie for it, nobody holds the award until one of them is ahead.',

  // 8 Trading
  'trade.title': 'Trading and harbours',
  'trade.lead':
    'After your roll, you may exchange cards with the other players and with the bank, as often as you like.',
  'trade.players': 'With other players',
  'trade.players1':
    'Only the player whose turn it is can make an offer: choose what you give, what you want and who may answer.',
  'trade.players2':
    'The others accept or decline. If several accept, you decide who you trade with. Nothing changes hands before you confirm.',
  'trade.players3':
    'Both sides give at least one card, so there are no gifts, and the same resource cannot be on both sides.',
  'trade.players4': 'One offer is open at a time; a new one replaces it.',
  'trade.players5': 'Players whose turn it is not cannot trade with each other.',
  'trade.bank': 'With the bank',
  'trade.bank1':
    'Give the bank **{bankRate} cards of the same resource** and take 1 card of another one. The bank must still have that card. To make several trades at once, tap once for each lot you give and each card you take.',
  'trade.harbours': 'With a harbour',
  'trade.harbours1':
    'A settlement or city on one of the two corners of a harbour gives you a better rate with the bank, from the moment it stands there.',
  'trade.harbours2':
    '**{portAny}:1 harbour:** give {portAny} cards of the same resource, whichever it is.',
  'trade.harbours3':
    '**{portOne}:1 harbour:** give {portOne} cards of the resource on its sign. Other resources keep their usual rate.',
  'trade.harbours4': 'With several harbours, the best rate for each resource applies.',
  'trade.picture':
    'Two harbours on the coast, one for any resource at {portAny}:1 and one for wool at {portOne}:1. The two corners where a settlement or city can use the first harbour are marked.',

  // 9 The Robber
  'robber.title': 'The Robber',
  'robber.lead':
    'A 7 is the most common roll. No tile produces, and the following happens in order.',
  'robber.discard': 'Discard',
  'robber.discard1':
    'Every player who holds **more than {safe} resource cards** ({safeTwo} with two players) gives half of them back to the bank, rounded down. This includes the player who rolled. Each player chooses their own cards.',
  'robber.discard2': 'Development cards do not count and are never discarded.',
  'robber.discardTable': 'How many cards to discard',
  'robber.move': 'Move the Robber',
  'robber.move1':
    'The player who rolled moves the Robber to **another** tile. The desert is allowed. While the Robber stands on a tile, it produces nothing for anybody.',
  'robber.steal': 'Steal a card',
  'robber.steal1':
    'That player then takes one card at random from someone with a settlement or city on the tile. With several such players, they choose one. A player without cards cannot be robbed.',
  'robber.steal2': 'Only the two players involved see which card it was.',
  'robber.picture':
    'The Robber stands on fields with an 8. A red settlement and a pink city are on the corners of the tile: either player can be robbed, and neither receives grain when an 8 is rolled.',
  'robber.knight': 'With a Knight',
  'robber.knight1': 'A Knight also moves the Robber and steals a card, but nobody has to discard.',
  'robber.friendly': 'The Friendly Robber',
  'robber.friendly1':
    'This is on when two play; with more players, the host can switch it on. The Robber may not be moved to a tile where another player with {friendly} points or fewer has built. Only points that everybody can see count. If that rules out every tile, all of them are allowed.',

  // 10 Development cards
  'cards.title': 'Development cards',
  'cards.lead':
    'A development card costs 1 wool, 1 grain and 1 ore. You draw it from the top of a shuffled deck, and the others see only that you bought one.',
  'cards.rules': 'Rules for all cards',
  'cards.rules1': 'You may buy as many as you can pay for.',
  'cards.rules2': 'A card may not be played in the turn in which you bought it.',
  'cards.rules3': 'You may play one card in a turn. Victory Point cards are never played.',
  'cards.rules4': 'Only a Knight may be played before the roll. All others are for after it.',
  'cards.rules5':
    'Used cards do not go back into the deck. When all {deck} have been drawn, no more can be bought.',
  'cards.each': 'The cards one by one',
  'cards.inDeck': '{n} of {deck} cards',
  'cards.knight':
    'Move the Robber to another tile and steal a card from a player there. The Knight stays on your side of the table and counts towards Largest Army.',
  'cards.victory_point':
    'Worth 1 point from the moment you draw it. It stays secret until the game ends. If it brings you to the points you need, you win at once.',
  'cards.road_building':
    'Place 2 roads for free, by the usual rules, before you do anything else. If you have only one road or one spot left, you place one. If you have none, the card is used up without effect.',
  'cards.year_of_plenty':
    'Take any 2 resource cards from the bank, the same or different. The bank must have them. If only one card is left in the whole bank, you receive that one.',
  'cards.monopoly':
    'Name one resource. All other players give you every card of it that they hold. If nobody has any, the card is still used up.',

  // 11 Largest Army
  'army.title': 'Largest Army',
  'army.lead':
    'The first player who has **played {armyMin} Knights** receives Largest Army, worth **{award} points**.',
  'army.rule1': 'Only Knights that have been played count, not those in the hand.',
  'army.rule2':
    'Another player takes the award by having played **more** Knights than the holder. A tie is not enough.',
  'army.rule3': 'Played Knights stay with their player, so an army never gets smaller.',

  // 12 Winning
  'winning.title': 'Winning the game',
  'winning.lead':
    'You win as soon as you have the points you need during your own turn. The game notices this by itself and ends at once.',
  'winning.rule1': 'Hidden Victory Point cards count. They are shown to everybody at the end.',
  'winning.rule2':
    'If you reach the points during the turn of another player, for example because Longest Road passes to you, you win when your next turn begins, provided you still have them.',
  'winning.rule3':
    'The game can also be won before the roll, for example with a Knight that brings Largest Army.',
  'winning.after':
    'After the end you can look at a summary of the game. It also counts on the leaderboard of every player.',

  // 13 Two players
  'two.title': 'Rules for two',
  'two.lead':
    'Two players use the same rules with a few other numbers. A new lobby opens with them. They are still being tried out, so the host can change them freely.',
  'two.target': '**{targetTwo} points** to win instead of {target}.',
  'two.safe': '**{safeTwo} cards** are safe when a 7 is rolled, instead of {safe}.',
  'two.time': '**{turnSecondsTwo} seconds** for a turn instead of {turnSeconds}.',
  'two.trade':
    'You may trade with each other and with the bank at {bankRate}:1. The host can switch off trading between players, or let the bank trade at {bankRateLow}:1.',
  'two.plan': 'Plan for more than buildings',
  'two.plan1':
    'All your settlements and cities together bring {buildingPoints} points. For {targetTwo}, you also need Longest Road, Largest Army or Victory Point cards.',

  // 14 Options
  'options.title': 'Options of the host',
  'options.lead':
    'The host sets these in the lobby under "{uiRules}". Everybody can read them there and, during a game, in the menu under "{uiMenuRules}". Once the game has started, they are fixed.',
  'options.styles': 'Game styles',
  'options.styles1':
    'A game style sets all options at once; the host can then change single ones. Only "{styleTwo}" and "{styleBusy}" bring the special numbers for two players. The others keep their own, also with two. The Friendly Robber is on in every style when two play.',
  'options.rules': 'Numbers that can be changed',
  'options.rules1':
    'Points to win can go up to {targetMax} with the standard supplies. With more pieces and cards, the limit rises to {targetTop} at most.',
  'options.more': 'Other options',
  'options.board':
    '**Board:** the random island, the beginner island or a drawn map. Tiles with equal numbers never touch, unless the host changes "{uiNumbers}". With "{uiApart}", two tiles of the same kind also never touch.',
  'options.fog':
    '**Hidden tiles** and **Hidden numbers:** off at first. A hidden tile opens for everybody once somebody builds a settlement or a road beside it. The Robber may be put on it, but does not open it. The switches are for the whole board; a drawn map can also have fog on some of its tiles.',
  'options.order': '**Seat order:** random, or as in the lobby.',
  'options.start':
    '**Starting cards:** from the second settlement, or a fixed hand for everybody (at first 2 brick, 2 lumber, 2 wool and 2 grain).',
  'options.timer': '**Turn timer:** on or off, with other times to roll and to play.',
  'options.trade': '**Player trading:** on, or only with the bank.',
  'options.friendly': '**Friendly Robber:** on or off. It starts on for two players.',

  // 15 Seas
  'seas.title': 'Seas: the new rules',
  'seas.lead':
    'Seas adds water, ships and more islands. All the rules before this part still apply; here is only what is new.',
  'seas.start': 'How to play it',
  'seas.start1':
    'The host picks Seas in the lobby. Alone, tap "{uiPlay}", "{uiComputer}" and then Seas. The land and the numbers are dealt anew for every game.',
  'seas.islands': 'New islands',
  'seas.islands1':
    'In **First Voyage**, everybody begins on the big island. Your first settlement on each small island brings **{islandBonus} extra points**, also when somebody else lives there already. You keep them until the end.',
  'seas.islands2': 'You need **{targetSeas} points** to win, also with two players.',
  'seas.gold': 'Gold fields',
  'seas.gold1':
    'When the number of a gold field is rolled, you choose the cards yourself: 1 for each settlement beside it, 2 for each city. You may mix them, as long as the bank has them.',
  'seas.gold2': 'The Robber blocks a gold field like any other tile.',
  'seas.more': 'Also in this part',
  'seas.more1': '**Ships** carry you over the water.',
  'seas.more2': '**The Pirate** does at sea what the Robber does on land.',
  'seas.more3': '**Two players** share the islands with two colours that nobody plays.',

  // 16 Ships
  'ships.title': 'Ships',
  'ships.lead':
    'A ship is a road on the water. It costs **1 lumber and 1 wool**, and every player has {ships}.',
  'ships.build': 'Building a ship',
  'ships.build1': 'A ship lies on an edge with water on one side or on both.',
  'ships.build2':
    'It continues from your own settlement or city, or from your own ship. You cannot sail on past a building of another player.',
  'ships.build3':
    'On a coast there is room for one road or one ship, not for both. The app asks which one you want.',
  'ships.build4': 'A road and a ship only join where you have a settlement or a city between them.',
  'ships.build5':
    'In the opening, you may place a ship instead of a road. With Road Building, each of the two pieces can be a road or a ship.',
  'ships.picture':
    'Two blue ships lead away from a blue settlement. The next one can go to either place with a tick. The crossed edge has land on both sides: no ship fits there.',
  'ships.land': 'Reaching land',
  'ships.land1':
    'Where your ships touch a coast, you may build a settlement, and the distance rule applies as always. From there, go on by road or by ship.',
  'ships.move': 'Moving a ship',
  'ships.move1':
    'Once in your turn, after the roll, you may move one ship to any place where you could build it. Tap the ship, then the new place.',
  'ships.move2':
    'It has to lie at the open end of a line. Ships between two of your buildings stay.',
  'ships.move3': 'A ship that you built in this turn stays, and so does one beside the Pirate.',
  'ships.route': 'The longest route',
  'ships.route1':
    'Longest Road counts ships as well: the longest line of roads and ships together, joined at your settlements and cities.',

  // 17 The Pirate
  'pirate.title': 'The Pirate',
  'pirate.lead':
    'After a 7 or with a Knight, you move **either the Robber or the Pirate**, never both.',
  'pirate.where': 'Where it goes',
  'pirate.where1': 'To any other tile of water, or off the map, where it bothers nobody.',
  'pirate.steal': 'Taking a card',
  'pirate.steal1':
    'You take one card at random from a player with a ship beside the Pirate. If there are several, you choose the player.',
  'pirate.block': 'Blocking ships',
  'pirate.block1':
    'While it lies there, nobody can build a ship on the edges of its tile, move one there, or move one away.',
  'pirate.picture':
    'The Pirate lies beside both red ships, so the red player can lose a card. No ship can go to the crossed edge. The edge with the tick does not touch the Pirate and is free.',

  // 18 Seas for two
  'seasTwo.title': 'Seas for two',
  'seasTwo.lead':
    'With two players, Seas has rules of its own: two more colours on the board, two rolls in every turn, and trade tokens. They take the place of chapter 13, "Rules for two".',
  'seasTwo.neutral': 'The neutral colours',
  'seasTwo.neutral1':
    'Two colours belong to nobody. Each begins with one settlement on the big island.',
  'seasTwo.neutral2':
    '**When you build a road,** you then place a road for one of them. It is free, and you choose where.',
  'seasTwo.neutral3':
    '**When you build a settlement,** you place a settlement for one of them, or a road if no settlement fits.',
  'seasTwo.neutral4':
    'Ships, cities and the opening place nothing for them. They receive no cards, cannot be robbed and cannot win. If one of them has the longest road, nobody gets those points.',
  'seasTwo.rolls': 'Two rolls',
  'seasTwo.rolls1':
    'Roll twice at the start of your turn. Both rolls count in full, also a 7. The second number is always different from the first.',
  'seasTwo.tokens': 'Trade tokens',
  'seasTwo.tokens1': 'You begin with **{tokensStart}**. There are {tokensAll} in all.',
  'seasTwo.tokens2':
    'A settlement beside a desert brings **{tokensDesert}**, one on a coast **{tokensCoast}**, and one at both brings both.',
  'seasTwo.tokens3':
    'Once in a turn, you may give up a Knight you have played for **{tokensKnight}**. This can cost you Largest Army.',
  'seasTwo.spend': 'Using tokens',
  'seasTwo.spend1': 'Once in your turn, before or after a roll, tokens pay for one of these:',
  'seasTwo.spend2':
    '**Swap 2 cards:** take two cards at random from the other player, then give back two of your choice.',
  'seasTwo.spend3':
    '**Robber away:** send the Robber to the desert, or off the board if there is none. You take no card.',
  'seasTwo.spend4':
    'Either costs 1 token, or 2 if you have more points than the other player. Hidden cards do not count for this.',

  // Against the computer
  'computer.title': 'Against the computer',
  'computer.lead':
    'You can play alone, one against one, at any time and without a connection. Tap "{uiPlay}" and then "{uiComputer}".',
  'computer.who': 'The opponents',
  'computer.relaxed': '**Relaxed** builds and expands, and mostly leaves you in peace.',
  'computer.sharp':
    '**Sharp** plans ahead, races you to good places and sends the Robber where it hurts.',
  'computer.simple':
    '**Simple** is the opponent for Seas. It knows all the rules and can sail, but it does not plan far ahead.',
  'computer.differs': 'What is different',
  'computer.differs1':
    'The rules for two apply, with **{targetTwo} points** to win. In Seas, it is **{targetSeas}**.',
  'computer.differs2': 'You both trade with the bank and at harbours, not with each other.',
  'computer.differs3':
    'There is no turn timer, and the game waits for you. Leave whenever you like and go on later.',
  'computer.daily': 'The daily island',
  'computer.daily1':
    'Every day brings one island that is the same for everybody, up to **{dailyPoints} points**. The shape of the land and the opponent change, and many days have a rule of their own.',
  'computer.daily2':
    'Try as often as you like: any win wins the day. A loss ends the days won in a row, but not the days played.',
  'computer.fair': 'Does it play fair?',
  'computer.fair1':
    'Yes. It sees neither your cards nor the dice to come, and the dice are the same for both of you. Like an attentive player, Sharp does remember which cards you have received and spent.',

  // Connecting
  'connect.title': 'Connecting phones',
  'connect.lead':
    'The phones talk to each other directly, over the same Wi-Fi or over the hotspot of one of them. No account and, once the app is stored, no internet is needed. Are you not in the same place? Then tap "{uiPlay}" and "{uiOnline}".',
  'connect.network': 'Choose a network',
  'connect.network1':
    '**The same Wi-Fi:** connect every phone to it. It does not need internet access.',
  'connect.network2':
    '**A hotspot:** one player switches on the hotspot of their phone, and the others join it like any Wi-Fi.',
  'connect.network3':
    'Guest and public networks often keep phones apart. If connecting fails on one, use a hotspot.',
  'connect.add': 'Add the players',
  'connect.picture':
    'Two steps. First the joining phone scans the code of the host. Then the host scans the code of the joining phone.',
  'connect.scan1': 'The new player scans the host',
  'connect.scan2': 'The host scans the new player',
  'connect.host': 'Host',
  'connect.guest': 'Player',
  'connect.step1': 'The host enters a name, taps "{uiHost}" and then "{uiAdd}" in the lobby.',
  'connect.step2':
    'The new player enters a name, taps "{uiJoin}" and points the camera at the code of the host.',
  'connect.step3':
    'The new player now shows a code too. Hold it in front of the camera of the host. The phones connect by themselves.',
  'connect.step4':
    'Repeat this for every player. Each of them ticks "{uiReady}", and the host taps "{uiStart}".',
  'connect.camera':
    'Allow the camera when the app asks for it. A code is valid for {codeMinutes} minutes; after that the host makes a new one.',
  'connect.text': 'Without a camera',
  'connect.text1':
    'Under "{uiInstead}", both codes can be copied and pasted as text, for example with a messaging app. The joining phone finds its own text under "{uiSend}".',
  'connect.honest':
    'This version is still being tested. Not every combination of phones and networks has been tried.',

  // Trouble
  'trouble.title': 'If something goes wrong',
  'trouble.scan': 'The code is not read',
  'trouble.scan1':
    'Turn up the brightness of the phone that shows the code. Tap the code to enlarge it.',
  'trouble.scan2':
    'Hold both phones still, with the whole code in the picture and no reflections on the screen.',
  'trouble.scan3':
    'If the camera stays dark, check that the app may use it, or use the text instead.',
  'trouble.join': 'The phones do not connect',
  'trouble.join1': 'Check that both phones are on the same Wi-Fi or hotspot, not on mobile data.',
  'trouble.join2': 'Switch off any VPN on both phones.',
  'trouble.join3': 'Start again with "{uiAgain}". Every attempt needs new codes.',
  'trouble.join4': 'Try a hotspot instead of the Wi-Fi, or let another phone provide it.',
  'trouble.version': 'Different versions',
  'trouble.version1':
    'All phones need the same version of the app. If one of them shows "{uiUpdate}" on the home screen, tap "{uiApply}". It needs the internet for that.',
  'trouble.lost': 'A player drops out',
  'trouble.lost1': 'The game pauses for everybody. Nothing is lost.',
  'trouble.lost2': 'The host taps "{uiReconnect}" and shows a new code.',
  'trouble.lost3':
    'The missing player taps "{uiRejoin}" and scans it. Then the host scans the answer, like the first time.',
  'trouble.host': 'The host closes the app',
  'trouble.host1':
    'The game is saved on the phone of the host. The host finds it on the home screen under "{uiUnfinished}" and taps "{uiResume}". Then the others are called back one by one.',

  // Hosting
  'hosting.title': 'Tips for the host',
  'hosting.lead': 'The phone of the host runs the game for everybody. If it stops, the game waits.',
  'hosting.tip1': '**Power:** start with a full battery or plug the phone in.',
  'hosting.tip2':
    '**Stay in the app:** do not switch to another app or lock the phone during the game. The others may lose the connection.',
  'hosting.tip3':
    '**Screen:** the app asks the phone to keep the screen on. If it turns off all the same, set a longer time in the settings of the phone.',
  'hosting.tip4':
    '**Calls:** switch on "do not disturb", so that a call does not interrupt the game.',
  'hosting.tip5': '**Distance:** stay in one room, close to the hotspot or the Wi-Fi.',
  'hosting.tip6':
    '**Which phone:** any phone can be the host, and it does not have to be the one with the hotspot. A newer phone with a good battery is a sound choice.',

  // Install
  'install.title': 'Installing the app',
  'install.lead':
    'Installed on the home screen, {app} opens like any other app and starts without the internet.',
  'install.ios': 'iPhone and iPad',
  'install.ios1': 'Open the page of the game in Safari.',
  'install.android': 'Android',
  'install.android1': 'Open the page of the game in Chrome.',
  'install.android2':
    'Open the menu of the browser and tap "Install app" or "Add to Home screen". The wording depends on the browser.',
  'install.offline': 'Ready without the internet',
  'install.offline1':
    'Open the installed app once while you are online. When the home screen shows "{uiOffline}", everything is stored on the phone.',
  'install.data': 'Your games and maps',
  'install.data1':
    'Saved games, maps, replays and the leaderboard are kept on this phone only. If you delete the app or the data of the browser, they are gone.',
  'install.data2':
    'On an iPhone, the installed app does not see what was saved in Safari. Install it before you start to collect games.',

  // What this game uses
  'now.target': '{n} points to win',
  'now.pieces': '{roads} roads, {settlements} settlements and {cities} cities for each player',
  'now.ships': '{n} ships for each player',
  'now.seasOff': 'Seas is not used in this game',
  'now.seasTwo': 'This is a game of Seas, with the rules of the chapter "{seasTwo}"',
  'now.bank': '{n} cards of each resource in the bank',
  'now.deck': '{n} development cards',
  'now.safe': '{n} cards are safe on a 7',
  'now.friendlyOn': 'The Friendly Robber is on',
  'now.friendlyOff': 'The Friendly Robber is off',
  'now.roadMin': 'Longest Road from {n} roads',
  'now.armyMin': 'Largest Army from {n} Knights',
  'now.rates': 'Harbours {any}:1 and {one}:1, bank {bank}:1',
  'now.bankOnly': 'No trading between players',
  'now.timer': '{roll} seconds to roll, {turn} for the turn',
  'now.timerOff': 'The turn timer is off',
  'now.fixed': 'Everybody starts with a fixed hand',
  'now.standard': 'First cards from the second settlement',
} as const;

export type HelpKey = keyof typeof helpEn;
