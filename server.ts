import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import express from 'express';
import { createAdminRouter } from './server/adminRoutes.ts';
import { createBadgeRouter } from './server/badgeRoutes.ts';
import { createCircleRouter } from './server/circleRoutes.ts';
import { createMusicRouter } from './server/musicRoutes.ts';
import { createProfileRouter } from './server/profileRoutes.ts';
import { createPushRouter } from './server/pushRoutes.ts';
import { createStudioRouter } from './server/studioRoutes.ts';
import { createWorkspaceRouter } from './server/workspaceRoutes.ts';
import {
  createPremiumRouter,
  createPremiumWebhookHandler,
} from './server/premiumRoutes.ts';
import { createVpsAuthRouter } from './server/vpsAuthRoutes.ts';
import { createVpsDataRouter } from './server/vpsDataRoutes.ts';
import {
  createVpsMediaRouter,
  createVpsUploadsStaticHandler,
} from './server/vpsMediaRoutes.ts';
import {
  assertVpsConfigReady,
  loadVpsServerConfig,
} from './server/vpsMigrationConfig.ts';
import type { FirestoreConfig } from './server/firestoreRest.ts';

function loadFirebaseAppletConfig(): FirestoreConfig {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<FirestoreConfig>;
    return {
      projectId: String(parsed.projectId || ''),
      firestoreDatabaseId:
        typeof parsed.firestoreDatabaseId === 'string'
          ? parsed.firestoreDatabaseId
          : undefined,
    };
  } catch {
    return { projectId: '' };
  }
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.disable('x-powered-by');
  const vpsConfig = loadVpsServerConfig();
  if (vpsConfig.provider === 'vps') {
    assertVpsConfigReady(vpsConfig);
  }
  const firebaseConfig =
    vpsConfig.provider === 'vps' ? { projectId: '' } : loadFirebaseAppletConfig();

  app.get('/api/backend/mode', (_req, res) => {
    res.json({
      provider: vpsConfig.provider,
      vpsDatabaseConfigured: Boolean(vpsConfig.databaseUrl),
      firebaseConfigured: Boolean(firebaseConfig.projectId),
    });
  });

  // VPS self-hosted media upload & static serving (raw body parser handled inside router)
  app.use('/api/vps/media', createVpsMediaRouter(vpsConfig));
  app.get('/uploads/:folder/:filename', createVpsUploadsStaticHandler(vpsConfig));

  app.post(
    '/api/premium/webhook',
    express.raw({ type: 'application/json', limit: '256kb' }),
    createPremiumWebhookHandler(firebaseConfig)
  );
  const defaultJsonParser = express.json({ limit: '256kb' });
  const circlesJsonParser = express.json({ limit: '1mb' });
  app.use('/api', (req, res, next) => {
    if (req.path === '/studio/ai-transcribe' || req.path.startsWith('/vps/media')) {
      next();
      return;
    }
    if (req.path.startsWith('/circles')) {
      circlesJsonParser(req, res, next);
      return;
    }
    defaultJsonParser(req, res, next);
  });

  // Mikrus VPS PostgreSQL + JWT Auth API routes
  app.use('/api/vps/auth', createVpsAuthRouter(vpsConfig));
  app.use('/api/vps', createVpsDataRouter(vpsConfig));

  app.use('/api/admin', createAdminRouter(firebaseConfig));
  app.use('/api/badges', createBadgeRouter(firebaseConfig));
  app.use('/api/circles', createCircleRouter(firebaseConfig));
  app.use('/api/music', createMusicRouter());
  app.use('/api/profile', createProfileRouter(firebaseConfig));
  app.use('/api/push', createPushRouter(firebaseConfig));
  app.use('/api/studio', createStudioRouter(firebaseConfig));
  app.use('/api/workspace', createWorkspaceRouter());
  app.use('/api/premium', createPremiumRouter(firebaseConfig));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
      plugins: [
        {
          name: 'vibely-disable-vite-client-ws',
          apply: 'serve',
          enforce: 'post',
          transform(code, id) {
            const cleanId = id.split('?')[0].replace(/\\/g, '/');
            if (!cleanId.endsWith('/vite/dist/client/client.mjs')) {
              return null;
            }
            const connectCall = 'transport.connect(createHMRHandler(handleMessage));';
            if (!code.includes(connectCall)) {
              return null;
            }
            return {
              code: code
                .replace('console.debug("[vite] connecting...");', '')
                .replace(connectCall, '/* HMR disabled: WebSocket transport disabled */'),
              map: null,
            };
          },
        },
      ],
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Vibely server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
