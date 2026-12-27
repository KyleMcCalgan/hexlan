/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

/** Set by vite.config.ts: which build is being produced. */
declare const __BUILD_TARGET__: 'web' | 'android';
/** From package.json. */
declare const __APP_VERSION__: string;
/** Short git commit of the build, or "dev". */
declare const __COMMIT__: string;
/** Where online play goes (ADR-014). Empty in an app without it. */
declare const __RELAY_URL__: string;
