/**
 * About and versions (D-114): loaded with its page and not at the start, so it has a catalogue of its own.
 * The release notes are for players: what they can do now, in plain words. What each one stands beside, its date and
 * its picture are in src/ui/about/releases.ts; how to add one is in release-and-update-process.md.
 */
export const aboutEn = {
  version: 'Version {version}',
  updateWaiting: 'A new version is waiting. Tap "{button}" on the home screen to get it.',

  news: "What's new",
  current: 'You have this one',
  first: 'Where it all began',
  everyone: 'Everyone has to update',
  everyoneWhy:
    'Phones with an older version cannot join. Update them all before you play together.',
  together: 'Plays together with version {version}, so nobody has to update first.',

  '0.14.0.title': 'Seas: ships and new islands',
  '0.14.0.seas':
    'A new way to play, for 2 to 4. Build ships, settle the small islands and choose your own cards at the gold fields. Classic stays as it was.',
  '0.14.0.pirate': 'A 7 or a Knight can move the Pirate now, which blocks ships and takes cards.',
  '0.14.0.two':
    'Seas for two comes with two neutral colours, two rolls in every turn and trade tokens.',
  '0.14.0.alone':
    'Try it against the computer: tap Play, Against the computer, then Seas. The opponent there is a simple one for now.',
  '0.14.0.book': 'The rulebook has four new chapters on Seas.',

  '0.13.0.title': 'Fog where you want it',
  '0.13.0.draw':
    'The map editor has a new tool, Fog. Drag over the tiles that should be hidden when a game begins.',
  '0.13.0.rules': 'The board rules still hide the whole board when you want that, on any map.',
  '0.13.0.old': 'Maps you drew before keep their fog. Open one in the editor to clear some of it.',

  '0.12.0.title': 'Islands in fog',
  '0.12.0.fog':
    'New in the board rules: hide the tiles, the numbers, or both. Build beside a tile to find out what it is.',
  '0.12.0.maps': 'Your own maps can lie in fog too. Look for Fog in the map editor.',
  '0.12.0.daily': 'Now and then the daily island is covered in fog.',
  '0.12.0.robber':
    'The Robber lands with a thud, and you see where another player is holding it before it comes down.',

  '0.11.0.title': 'Islands of every shape',
  '0.11.0.shapes':
    'The daily island now comes as a ring, a star, an hourglass and more. Once in a while it is tiny, or really big.',
  '0.11.0.rich':
    'Some days are rich and poor: a lot of one resource, and only a little of another.',
  '0.11.0.tablet': 'The Play window fits on a tablet held sideways, without scrolling.',

  '0.10.0.title': 'The daily island',
  '0.10.0.island':
    'A new island every day, the same for everybody: a short game against the computer, often with a rule of its own.',
  '0.10.0.streaks':
    'Two streaks: days played and days won. A loss ends only the second, and you can try again as often as you like.',
  '0.10.0.play': 'The Play window is tidier: on your own at the top, together below.',

  '0.9.3.title': 'A second way to connect',
  '0.9.3.ways':
    'Phones in one room also try their newer kind of address (IPv6), in case the usual one gets no answer.',
  '0.9.3.mobile':
    'The code leaves out addresses of the mobile network, which are no use in one room.',
  '0.9.3.advice':
    'When two phones cannot reach each other, the app says what to do: the same Wi-Fi, a hotspot, or online.',

  '0.9.2.title': 'Clearer connections',
  '0.9.2.camera':
    'The camera stays on until two phones are connected, because an iPhone can cut the connection without it.',
  '0.9.2.report':
    'If phones cannot connect, the report says whether they heard each other, and it can be copied.',
  '0.9.2.waiting': 'The phone that joins also says when connecting takes too long.',

  '0.9.1.title': 'Better on the iPhone',
  '0.9.1.scan':
    'Fixed: joining in one room failed when the host took longer than 15 seconds to scan the answer.',
  '0.9.1.online':
    'Online, a phone that was locked notices a lost connection sooner, and joining tries a few times before it gives up.',
  '0.9.1.screen':
    'An iPhone that cannot keep its screen on during a game now says so in the lobby, and what to do about it.',
  '0.9.1.cards': 'The cards on the home screen look right on older iPhones.',

  '0.9.0.title': 'A well-kept secret',
  '0.9.0.secret':
    'There is a new secret on the badge page. It gives a hint, and the rest is up to you.',
  '0.9.0.others': 'When you have it, the others only see that you know something they do not.',
  '0.9.0.badges': 'That makes 29 badges to collect.',

  '0.8.1.title': 'Equal numbers apart',
  '0.8.1.numbers':
    'Fixed: two tiles with the same number no longer lie next to each other, in every game style.',
  '0.8.1.tiles':
    'The kinds of tile fall at random again, so two of the same kind can be neighbours.',
  '0.8.1.switch': 'The host can change both in the rules, under Board.',

  '0.8.0.title': 'Play online',
  '0.8.0.room':
    'Play with friends who are somewhere else. Open a room under Play, and share its code or its link.',
  '0.8.0.back': 'If a connection drops, the game waits and the phone comes back by itself.',
  '0.8.0.free':
    'Online play is free, with a limited time each day for all rooms together. When it is used up, the app says when it is back.',
  '0.8.0.near': 'In one room everything works as before, without the internet.',

  '0.7.2.title': 'Fairer islands',
  '0.7.2.apart':
    'Two tiles of the same kind never lie next to each other, on every island and on your own maps.',
  '0.7.2.robber':
    'With two players, the Friendly Robber is on: it keeps off anybody with 2 points or fewer.',
  '0.7.2.switch': 'Do you prefer the old way? The host can switch off both in the rules.',

  '0.7.1.title': 'A calmer menu',
  '0.7.1.start': 'Hear the tiles go down when a new game starts.',
  '0.7.1.menu':
    'The menu in the game is sorted: things to look up, settings, and the way out. "Board as text" is gone.',
  '0.7.1.map': 'Playing on a drawn map? Save it from the settings in the same menu.',

  '0.7.0.title': 'Say it with a goat',
  '0.7.0.send':
    'Tap the smiling button and send an emote. There are seven, each with its own movement and sound, and everybody sees who sent it.',
  '0.7.0.badges': 'Show off: any badge you have earned can be sent as well.',
  '0.7.0.when':
    'Send one whenever you like, also when it is not your turn and after somebody has won. After each one you wait five seconds.',
  '0.7.0.off':
    'Had enough? Turn emotes off in the menu, or tap a player to turn off only theirs. Nobody is told.',

  '0.6.0.title': 'Quicker trades, more to look back on',
  '0.6.0.bank':
    'Trade with the bank several times in one go: with eight of a kind you get two cards at once.',
  '0.6.0.board':
    'Games start on the flat board. The 3D board is one tap away in the menu, and your phone remembers your choice.',
  '0.6.0.trading':
    'A new page after the game shows who traded with whom, and what the bank cost you.',
  '0.6.0.moments':
    'Another one collects the best moments: the best roll, the longest road, and what a Monopoly brought in.',
  '0.6.0.time':
    'See how long everybody took: before the roll, and from the roll to handing the turn on.',
  '0.6.0.notes': 'This page now tells you what is new.',

  '0.5.0.title': 'Badges to collect',
  '0.5.0.collect': 'There are 28 badges for what happens in your games, from Timber to Starlight.',
  '0.5.0.again': 'You can earn a badge again and again, and you never lose one.',
  '0.5.0.show': 'Pick up to three to show beside your name in the lobby.',
  '0.5.0.starlight':
    'A Starlight badge gets a scene of its own, and the whole table hears about it.',
  '0.5.0.count':
    'Games you finish from this version on count. Against the computer you can earn some of them.',

  '0.4.0.title': 'Somebody to play when nobody is there',
  '0.4.0.computer':
    'Play against the computer on your own phone. Relaxed leaves you in peace, Sharp does not.',
  '0.4.0.buy': 'One tap buys a development card.',
  '0.4.0.route': 'Tap any road to see the longest route through it.',
  '0.4.0.payout': 'After a roll, the tiles that pay out stand out from the rest.',
  '0.4.0.log': 'The game log tells the story in pictures.',
  '0.4.0.stats': 'Look up the statistics while you are still playing.',

  '0.3.0.title': 'Watch it all again',
  '0.3.0.replays': "Replay a finished game move by move, with everybody's cards on the table.",
  '0.3.0.rulebook':
    'The rulebook has quick rules, every detail, and help when phones will not connect.',
  '0.3.0.home': 'Swipe between Play, Maps and Replays on the new home screen.',
  '0.3.0.cards': 'The development cards have new pictures.',
  '0.3.0.back': "Every page has the same way back, and the phone's own back button works too.",

  '0.2.0.title': 'Make it yours',
  '0.2.0.colours': 'Choose any colour for your pieces, as long as nobody else has one like it.',
  '0.2.0.maps': 'Draw your own island in the map editor and play on it.',
  '0.2.0.upright': 'Hold the phone upright or sideways, even in the middle of a game.',
  '0.2.0.resume':
    'An unfinished game is saved by itself, and a leaderboard counts who wins the most.',
  '0.2.0.sound': 'Set the volume with a slider. A soft tick warns you when your time runs short.',
  '0.2.0.look': 'The flat board has a new look, and an island rises when the app opens.',

  '0.1.0.title': 'Land in sight',
  '0.1.0.pairing': 'Scan a code to join: two to four phones in one room, without the internet.',
  '0.1.0.board': 'A 3D island to move, turn and zoom with your fingers.',
  '0.1.0.trade': 'Trade with each other, with the bank and at the harbours.',
  '0.1.0.cards': 'Development cards, the Robber, the Longest Road and the Largest Army.',
  '0.1.0.clock': 'Sounds, and a turn timer for friends who think too long.',
  '0.1.0.winner': 'A winner screen, and pages of numbers about the whole game.',

  privacy: 'What stays with you',
  privacyText:
    'No accounts, no ads, nobody counting your taps. Your name and your games are stored on your phone. In a game, the phones talk directly to each other. Online, a relay passes their messages on and keeps none of them.',
  privacyCamera: 'The camera only reads the codes. Its pictures are never stored or sent.',

  support: 'For support',
  supportHint: 'If something goes wrong, these numbers help to find out why.',
  app: 'App version',
  commit: 'Build commit',
  protocol: 'Protocol version',
  rules: 'Rules version',
  saveFormat: 'Save format version',
  platform: 'Platform',
  target: 'Build target',
  storage: 'Storage',
  storagePersistent: 'Persistent',
  storageNotPersistent: 'Not guaranteed persistent',
  storageUnknown: 'Unknown',
  codename: '{app} is a working codename.',
} as const satisfies Record<string, string>;

export type AboutKey = keyof typeof aboutEn;
