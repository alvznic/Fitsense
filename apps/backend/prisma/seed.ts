import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

async function main() {
  const adminEmail = 'admin@fitsense.com';
  const rawPassword = 'admin123';
  const hashedPassword = await bcrypt.hash(rawPassword, 10);

  console.log(`Seeding Admin account: ${adminEmail}...`);

  const existingUser = await prisma.user.findUnique({
    where: { email: adminEmail },
    include: { admin: true }
  });

  if (existingUser) {
    // Update password
    await prisma.user.update({
      where: { id: existingUser.id },
      data: {
        password: hashedPassword,
        provider: 'LOCAL'
      }
    });

    if (!existingUser.admin || existingUser.admin.length === 0) {
      await prisma.admin.create({
        data: {
          userid: existingUser.id,
          firstName: 'FitSense',
          lastName: 'Admin'
        }
      });
    }

    console.log('Admin user updated successfully with password: ' + rawPassword);
  } else {
    const user = await prisma.user.create({
      data: {
        email: adminEmail,
        password: hashedPassword,
        provider: 'LOCAL',
        admin: {
          create: {
            firstName: 'FitSense',
            lastName: 'Admin'
          }
        }
      }
    });
    console.log('Admin user created successfully with ID:', user.id);
  }

  // ── Seed Exercise Catalog ────────────────────────────────────────────────
  console.log('Seeding Exercise catalog into database...');
  const seedDataPath = path.join(__dirname, 'exercises-seed-data.json');
  if (fs.existsSync(seedDataPath)) {
    const exercises = JSON.parse(fs.readFileSync(seedDataPath, 'utf-8'));
    for (const ex of exercises) {
      await prisma.exercise.upsert({
        where: { name: ex.name },
        update: ex,
        create: ex,
      });
    }
    console.log(`Successfully seeded ${exercises.length} exercises.`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
