import '../theme/badges.css';

// Everything about badges, in one chunk that is fetched when somebody has a badge to show or opens the page
// (performance-budgets.md). Only `on-demand.tsx` beside this file and the pages in src/ui/screens/on-demand.tsx load it.
export { BadgesScreen } from '../screens/BadgesScreen';
export { BadgeChoice, BadgeName, ShownBadgeArt } from './BadgeChoice';
export { GameBadges } from './GameBadges';
export { SeatPins } from './parts';
export { BadgeReveal } from './art';
