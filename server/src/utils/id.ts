import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { GAME_CONFIG } from '@wobble-wars/shared';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateId(prefix = ''): string {
  const uuid = randomUUID();
  return prefix ? `${prefix}_${uuid}` : uuid;
}

export function generateReconnectToken(): string {
  return randomBytes(24).toString('hex');
}

export function generateRoomCode(existingCodes: Set<string>): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < GAME_CONFIG.ROOM_CODE_LENGTH; i++) {
      code += ROOM_CODE_ALPHABET[randomInt(0, ROOM_CODE_ALPHABET.length)];
    }
    if (!existingCodes.has(code)) {
      return code;
    }
  }
  throw new Error('Failed to generate unique room code');
}
