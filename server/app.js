import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';

import swaggerSpec from './src/config/swagger.js';
import authRoutes from './src/routes/auth.routes.js';
import ticketRoutes from './src/routes/ticket.routes.js';
import lookupRoutes from './src/routes/lookup.routes.js';
import adminRoutes from './src/routes/admin.routes.js';

import { apiLimiter } from './src/middleware/rateLimit.js';
import { notFound, errorHandler } from './src/middleware/error.js';

const app = express();

// Security headers
app.use(helmet({ contentSecurityPolicy: false }));

app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173'
}));

app.use(express.json({ limit: '100kb' }));

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Helpdesk API is running'
  });
});

app.use('/api', apiLimiter);

app.use('/api/auth', authRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', lookupRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;