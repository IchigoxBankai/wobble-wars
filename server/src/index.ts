import express from 'express';
import http from 'node:http';
import cors from 'cors';
import { Server } from 'socket.io';
import RAPIER from '@dimforge/rapier3d-compat';
import { GAME_CONFIG } from '@wobble-wars/shared';
import { config } from './config/env.js';
import { attachSocketServer } from './networking/SocketServer.js';

export async function createAppServer() {
  await RAPIER.init();

  const corsOrigin = config.clientOrigins.includes('*') ? true : config.clientOrigins;

  const app = express();
  app.use(
    cors({
      origin: corsOrigin,
      credentials: true,
    })
  );
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'wobble-wars-server',
      physicsFps: GAME_CONFIG.PHYSICS_FPS,
      snapshotHz: GAME_CONFIG.SNAPSHOT_HZ,
      uptime: Math.round(process.uptime()),
    });
  });

  const server = http.createServer(app);
  const io = new Server(server, {
    cors: {
      origin: corsOrigin,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
    pingInterval: 10000,
    pingTimeout: 8000,
  });

  const { roomManager, dispose } = attachSocketServer(io);

  return { app, server, io, roomManager, dispose };
}

// Start server when run directly
const isMainModule =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop() ?? '');

if (isMainModule || process.env.NODE_ENV !== 'test') {
  createAppServer()
    .then(({ server, io, dispose }) => {
      server.listen(config.port, '0.0.0.0', () => {
        console.log(
          `[WobbleWars] Server listening on 0.0.0.0:${config.port} (origins: ${config.clientOrigins.join(', ')})`
        );
      });

      const shutdown = (signal: string) => {
        console.log(`[WobbleWars] Received ${signal}, shutting down gracefully...`);
        dispose();
        io.close(() => {
          server.close(() => {
            process.exit(0);
          });
        });
        setTimeout(() => process.exit(0), 4000).unref();
      };

      process.on('SIGINT', () => shutdown('SIGINT'));
      process.on('SIGTERM', () => shutdown('SIGTERM'));
    })
    .catch((err) => {
      console.error('Fatal server startup error:', err);
      process.exit(1);
    });
}
