import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../src/config/prisma.js';
import app from '../app.js';

export const api = request(app);
export { prisma };

export let employee;
export let agent;
export let admin;
export let category;

export async function setupData() {
  if (!process.env.DATABASE_URL?.includes('test')) {
    throw new Error('Refusing to clear data: DATABASE_URL is not the test database.');
  }

  await prisma.comment.deleteMany();
  await prisma.ticket.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();

  const password = await bcrypt.hash('Test@123', 10);

  employee = await prisma.user.create({
    data: {
      name: 'Test Employee',
      email: 'test.employee@helpdesk.com',
      password,
      role: 'EMPLOYEE',
    },
  });

  agent = await prisma.user.create({
    data: {
      name: 'Test Agent',
      email: 'test.agent@helpdesk.com',
      password,
      role: 'AGENT',
    },
  });

  admin = await prisma.user.create({
    data: {
      name: 'Test Admin',
      email: 'test.admin@helpdesk.com',
      password,
      role: 'ADMIN',
    },
  });

  category = await prisma.category.create({
    data: {
      name: 'Test Hardware',
    },
  });
}

export function tokenFor(user) {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: '1h',
    }
  );
}

export async function createTestTicket(user = employee) {
  return prisma.ticket.create({
    data: {
      title: 'Test Printer Issue',
      description: 'The office printer is not working.',
      priority: 'MEDIUM',
      createdById: user.id,
      categoryId: category.id,
    },
  });
}