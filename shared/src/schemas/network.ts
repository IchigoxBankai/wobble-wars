import { z } from 'zod';
import { WOBBLE_COLORS } from '../constants/colors.js';
import { GAME_CONFIG } from '../constants/game.js';

export const playerNameSchema = z
  .string()
  .trim()
  .min(1, 'Please enter a nickname')
  .max(GAME_CONFIG.MAX_PLAYER_NAME_LENGTH, `Max ${GAME_CONFIG.MAX_PLAYER_NAME_LENGTH} characters`)
  .regex(/^[\p{L}\p{N}_\- ]+$/u, 'Letters, numbers, spaces, - and _ only');

export const roomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .length(GAME_CONFIG.ROOM_CODE_LENGTH, `Room code must be ${GAME_CONFIG.ROOM_CODE_LENGTH} characters`)
  .regex(/^[A-Z0-9]+$/, 'Invalid room code format');

export const createRoomSchema = z.object({
  playerName: playerNameSchema,
  preferredColorIndex: z.number().int().min(0).max(WOBBLE_COLORS.length - 1).optional(),
});

export const joinRoomSchema = z.object({
  roomCode: roomCodeSchema,
  playerName: playerNameSchema,
  reconnectToken: z.string().min(8).max(128).optional(),
  preferredColorIndex: z.number().int().min(0).max(WOBBLE_COLORS.length - 1).optional(),
});

export const playerReadySchema = z.object({
  ready: z.boolean(),
});

export const selectColorSchema = z.object({
  colorIndex: z.number().int().min(0).max(WOBBLE_COLORS.length - 1),
});

export const playerInputSchema = z.object({
  seq: z.number().int().nonnegative().max(10_000_000),
  moveX: z.number().finite().min(-1.05).max(1.05),
  moveZ: z.number().finite().min(-1.05).max(1.05),
});
