import { gameMapSchema, gameRecordSchema } from '@/engine';
import { openStorage, type AppStorage } from '@/persistence';

/** Opens what this device remembers. Persistence knows the engine by type only, so the record's schema comes from here. */
export function openDeviceStorage(): Promise<AppStorage> {
  return openStorage({
    record: (value) => {
      const r = gameRecordSchema.safeParse(value);
      return r.success ? r.data : null;
    },
    map: (value) => {
      const r = gameMapSchema.safeParse(value);
      return r.success ? r.data : null;
    },
  });
}
