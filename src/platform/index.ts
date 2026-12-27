import { createAndroidPlatform } from './android';
import { createWebPlatform } from './web';
import type { PlatformServices } from './types';

export type {
  BoardChoice,
  BoardViewService,
  EmoteSetting,
  InstallHint,
  KeepAwakeService,
  OfflineReadiness,
  PlatformKind,
  PlatformServices,
  QrScanHandle,
  QrScannerService,
  RoomMemory,
  RoomMemoryService,
  ScanError,
  SoundName,
  SoundService,
  StorageEstimate,
  Unsubscribe,
} from './types';
export { createFakePlatform } from './fake';
export type { FakePlatform } from './fake';

/** Chooses the adapter at build time (`VITE_TARGET` is set through the Vite mode). */
export function createPlatform(): PlatformServices {
  return __BUILD_TARGET__ === 'android' ? createAndroidPlatform() : createWebPlatform();
}
export { textPacker } from './pack-text';
