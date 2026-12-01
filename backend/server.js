import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { initializeDatabase } from './config/db.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';
import authRoutes from './routes/authRoutes.js';
import budgetRoutes from './routes/budgetRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import savingsGoalRoutes from './routes/savingsGoalRoutes.js';
import transactionRoutes from './routes/transactionRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

// Load environment variables from backend/.env and project-root/.env
dotenv.config({ path: path.resolve(__dirname, '.env') });
dotenv.config({ path: path.resolve(rootDir, '.env') });

const cliArgs = process.argv.slice(2);
const portFlag = cliArgs.find((arg) => arg.startsWith('--port='));
const cliPort = portFlag ? Number(portFlag.split('=')[1]) : 0;

const app = express();
const PORT = cliPort || Number(process.env.PORT) || 3000;
const isProduction =
  process.env.NODE_ENV === 'production' || cliArgs.includes('--production');
const isStandaloneApi =
  process.env.STANDALONE_API === 'true' || cliArgs.includes('--standalone');

// Trust reverse proxy headers (required for secure cookies behind Cloud Run / reverse proxies)
app.set('trust proxy', 1);

// Explicit origin allowlist (never wildcard on authenticated routes)
const allowedOrigins = new Set(
  [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    process.env.APP_URL,
    process.env.FRONTEND_URL,
  ].filter(Boolean)
);

app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin / server-to-server requests with no Origin header
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      // Also allow matching current host dynamically in preview environments
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  })
);

app.use(express.json({ limit: '8mb' }));
app.use(express.urlencoded({ extended: true, limit: '8mb' }));

// Ensure persistent uploads directory exists and serve uploaded receipts
const uploadsDir = path.resolve(rootDir, 'database/uploads');
if (!fs.existsSync(path.join(uploadsDir, 'receipts'))) {
  fs.mkdirSync(path.join(uploadsDir, 'receipts'), { recursive: true });
}
app.use('/uploads', express.static(uploadsDir, { index: false }));

// API health check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

// Mount REST API routes
app.use('/api/auth', authRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/savings-goals', savingsGoalRoutes);

// Handle unknown /api/* routes before frontend fallback
app.use('/api', notFoundHandler);

async function setupFrontendAndStart() {
  initializeDatabase();

  if (isStandaloneApi) {
    app.get('/', (req, res) => {
      res.status(200).json({
        success: true,
        message: 'Auspify Expense Tracker API is running.',
      });
    });
  } else {
    if (!isProduction) {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        configFile: path.resolve(rootDir, 'vite.config.js'),
        server: {
          middlewareMode: true,
        },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distDir = path.resolve(rootDir, 'dist');
      if (fs.existsSync(distDir)) {
        app.use(express.static(distDir));
        app.get('*', (req, res) => {
          res.sendFile(path.join(distDir, 'index.html'));
        });
      }
    }
  }

  app.use(errorHandler);

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Auspify Expense Tracker server running on http://0.0.0.0:${PORT}`);
  });
}

setupFrontendAndStart().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
