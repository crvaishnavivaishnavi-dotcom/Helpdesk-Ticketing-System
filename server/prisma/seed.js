import 'dotenv/config';
import prisma from '../src/config/prisma.js';
import bcrypt from 'bcryptjs';

async function main() {
  console.log('Starting database seeding...');

  const accounts = [
    {
      name: 'Admin User',
      email: 'admin@helpdesk.com',
      password: 'Admin@123',
      role: 'ADMIN',
    },
    {
      name: 'Agent One',
      email: 'agent@helpdesk.com',
      password: 'Agent@123',
      role: 'AGENT',
    },
    {
      name: 'Employee One',
      email: 'employee@helpdesk.com',
      password: 'Employee@123',
      role: 'EMPLOYEE',
    },
  ];

  for (const account of accounts) {
    const hashedPassword = await bcrypt.hash(account.password, 10);

    await prisma.user.upsert({
      where: { email: account.email },
      update: {
        name: account.name,
        password: hashedPassword,
        role: account.role,
      },
      create: {
        name: account.name,
        email: account.email,
        password: hashedPassword,
        role: account.role,
      },
    });

    console.log(`Created/verified: ${account.email} (${account.role})`);
  }

  const categories = [
    'Hardware',
    'Software',
    'Network',
    'Account Access',
    'Other',
  ];

  for (const name of categories) {
    await prisma.category.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  console.log('5 categories created/verified.');
  console.log('Database seeding completed successfully!');
}

main()
  .catch((error) => {
    console.error('Seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });