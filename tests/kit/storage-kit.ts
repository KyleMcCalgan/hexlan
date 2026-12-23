import { gameMapSchema, gameRecordSchema } from '../../src/engine';
import type { StorageParsers } from '../../src/persistence';

export const parsers: StorageParsers = {
  record: (value) => {
    const r = gameRecordSchema.safeParse(value);
    return r.success ? r.data : null;
  },
  map: (value) => {
    const r = gameMapSchema.safeParse(value);
    return r.success ? r.data : null;
  },
};
