import type { ModelUrl } from './assets';

// Bundled with the app and precached, so the board loads offline. Never inlined: the content policy does not
// let the loader read data: URLs. The gold token is a rejected alternative and is not shipped.
const urls = import.meta.glob<string>(['./models/**/*.glb', '!./models/tokens/token_gold.glb'], {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
});

/** Address of a bundled model such as `terrain/timber.glb`. */
export const bundledModel: ModelUrl = (path) => urls[`./models/${path}`] ?? `missing/${path}`;
