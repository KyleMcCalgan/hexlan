import { RULES_VERSION } from '@/engine';
import { SAVED_GAME_FORMAT_VERSION } from '@/persistence';
import type { PlatformKind } from '@/platform';
import { PROTOCOL_VERSION } from '@/protocol';
import type { VersionInfo } from '@/stores';

/** Collects the version numbers that live in different modules for the version screen. */
export function collectVersionInfo(platformKind: PlatformKind): VersionInfo {
  return {
    appVersion: __APP_VERSION__,
    commit: __COMMIT__,
    protocolVersion: PROTOCOL_VERSION,
    rulesVersion: RULES_VERSION,
    saveFormatVersion: SAVED_GAME_FORMAT_VERSION,
    platformKind,
    buildTarget: __BUILD_TARGET__,
  };
}
