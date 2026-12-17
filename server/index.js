import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import swaggerUi from 'swagger-ui-express';

import swaggerSpec from './src/config/swagger.js';
import authRoutes from './src/routes/auth.routes.js';

import ticketRoutes from './src/routes/ticket.routes.js';

import lookupRoutes from './src/routes/lookup.routes.js';

import adminRoutes from './src/routes/admin.routes.js';

dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Swagger documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Helpdesk API is running',
  });
});

// Authentication routes
app.use('/api/auth', authRoutes);

app.use('/api/tickets', ticketRoutes);
app.use('/api', lookupRoutes);

app.use('/api/admin', adminRoutes);

// Start server
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Swagger docs at http://localhost:${PORT}/api-docs`);
});