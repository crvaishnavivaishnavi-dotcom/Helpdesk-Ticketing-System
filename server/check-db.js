import 'dotenv/config';
import prisma from './src/config/prisma.js';
import bcrypt from 'bcryptjs';

async function testLogin() {
  try {
    const user = await prisma.user.findUnique({
      where: { email: 'admin@helpdesk.com' },
    });

    console.log('Account found:', !!user);

    if (user) {
      console.log('Role:', user.role);
      console.log(
        'Password matches:',
        await bcrypt.compare('Admin@123', user.password)
      );
    }
  } catch (error) {
    console.error(error);
  } finally {
    await prisma.$disconnect();
  }
}

testLogin();