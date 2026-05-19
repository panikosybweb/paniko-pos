import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';
import path from 'path';
import fs from 'fs';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { config } from './config';
import { errorHandler } from './common/middleware/errorHandler';
import { prisma } from './common/utils/prisma';
import jwt from 'jsonwebtoken';

import authRoutes from './modules/auth/auth.routes';
import usersRoutes from './modules/users/users.routes';
import categoriesRoutes from './modules/categories/categories.routes';
import productsRoutes from './modules/products/products.routes';
import ordersRoutes from './modules/orders/orders.routes';
import kitchenRoutes from './modules/kitchen/kitchen.routes';
import inventoryRoutes from './modules/inventory/inventory.routes';
import customersRoutes from './modules/customers/customers.routes';
import deliveriesRoutes from './modules/deliveries/deliveries.routes';
import reportsRoutes from './modules/reports/reports.routes';
import tablesRoutes from './modules/tables/tables.routes';
import shiftsRoutes from './modules/shifts/shifts.routes';
import paymentsRoutes from './modules/payments/payments.routes';
import printerRoutes from './modules/printer/printer.routes';

const app = express();
const httpServer = createServer(app);
let io: Server;

export const getIO = () => {
  if (!io) throw new Error('Socket.io not initialized');
  return io;
};

const start = async () => {
  io = new Server(httpServer, {
    cors: { origin: config.cors.origin, methods: ['GET', 'POST', 'PUT', 'DELETE'] },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Unauthorized'));
    try {
      const decoded = jwt.verify(token, config.jwt.secret) as any;
      socket.data.user = decoded;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`Client connected: ${socket.id} (user: ${socket.data.user?.userId})`);
    socket.on('disconnect', () => console.log(`Client disconnected: ${socket.id}`));
  });

  // Security middleware (skill: nodejs-backend-patterns)
  app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  }));
  app.use(compression());
  app.use(cors({
    origin: true,
    credentials: true,
  }));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(morgan('dev'));

  // Serve uploaded files
  app.use('/uploads', express.static(path.join(__dirname, '../../uploads')));

  // Rate limiting for auth endpoints (skill: nodejs-backend-patterns)
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    skipSuccessfulRequests: true,
    message: { success: false, error: { code: 'RATE_LIMIT', message: 'Demasiados intentos. Intenta de nuevo en 15 minutos.' } },
  });
  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/pin', authLimiter);

  // Health check with database status (skill: nodejs-backend-patterns)
  app.get('/api/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({
        success: true,
        data: {
          status: 'ok',
          timestamp: new Date().toISOString(),
          database: 'connected',
          uptime: process.uptime(),
        },
      });
    } catch {
      res.status(503).json({
        success: false,
        data: { status: 'degraded', database: 'disconnected' },
      });
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/categories', categoriesRoutes);
  app.use('/api/products', productsRoutes);
  app.use('/api/orders', ordersRoutes);
  app.use('/api/kitchen', kitchenRoutes);
  app.use('/api/inventory', inventoryRoutes);
  app.use('/api/customers', customersRoutes);
  app.use('/api/deliveries', deliveriesRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/tables', tablesRoutes);
  app.use('/api/shifts', shiftsRoutes);
  app.use('/api/payments', paymentsRoutes);
  app.use('/api/printer', printerRoutes);

  app.use(errorHandler);

  try {
    await prisma.$connect();
    console.log('Database connected');
  } catch (err) {
    console.error('Database connection failed:', err);
    process.exit(1);
  }

  httpServer.listen(config.port, '0.0.0.0', () => {
    console.log(`PANIKO API running on port ${config.port}`);
  });

  // Graceful shutdown (skill: nodejs-backend-patterns)
  const shutdown = async (signal: string) => {
    console.log(`\n${signal} received. Shutting down gracefully...`);
    io.close();
    httpServer.close(() => {
      console.log('HTTP server closed');
    });
    await prisma.$disconnect();
    console.log('Database disconnected');
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
};

start();
