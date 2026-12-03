import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { initRealtimeServer } from './src/server/realtime.ts';
import adminRoutes from './src/server/routes/adminRoutes.ts';
import cartRoutes from './src/server/routes/cartRoutes.ts';
import customerRoutes from './src/server/routes/customerRoutes.ts';
import deliveryRoutes from './src/server/routes/deliveryRoutes.ts';
import orderRoutes from './src/server/routes/orderRoutes.ts';
import paymentRoutes from './src/server/routes/paymentRoutes.ts';
import publicRoutes from './src/server/routes/publicRoutes.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'WelcomCafe Oceanic API' });
  });

  // Domain API Routes
  app.use('/api', publicRoutes);
  app.use('/api/cart', cartRoutes);
  app.use('/api/me', customerRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/delivery', deliveryRoutes);
  app.use('/api/admin', adminRoutes);

  // Vite Dev Middleware or Static Production Build
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  initRealtimeServer(server);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`WelcomCafe Oceanic server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
