import * as Crypto from 'expo-crypto';

import type { IsoDateTime } from '@/types';

/** Client-generated random UUID for new rows. */
export function newId(): string {
  return Crypto.randomUUID();
}

/** Current instant as an ISO string. */
export function nowIso(): IsoDateTime {
  return new Date().toISOString();
}
