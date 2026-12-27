import { RULES_VERSION } from '@/engine';
import type { PlatformKind } from '@/platform';
import { PROTOCOL_VERSION } from '@/protocol';
import { SAVE_FORMAT_VERSION } from '@/session';
import type { VersionInfo } from '@/stores';

/** Collects the version numbers that live in different modules for the version screen. */
export function collectVersionInfo(platformKind: PlatformKind): VersionInfo {
  return {
    appVersion: __APP_VERSION__,
    commit: __COMMIT__,
    protocolVersion: PROTOCOL_VERSION,
    rulesVersion: RULES_VERSION,
    saveFormatVersion: SAVE_FORMAT_VERSION,
    platformKind,
    buildTarget: __BUILD_TARGET__,
  };
}
