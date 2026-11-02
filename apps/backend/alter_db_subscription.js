const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  try {
    console.log('Adding subscription columns to customers table...');
    await prisma.$executeRawUnsafe(`ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "subscriptionTier" text DEFAULT 'FREE_TRIAL';`);
    await prisma.$executeRawUnsafe(`ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "subscriptionStatus" text DEFAULT 'TRIALING';`);
    await prisma.$executeRawUnsafe(`ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "trialStartDate" timestamp with time zone DEFAULT now();`);
    await prisma.$executeRawUnsafe(`ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "trialEndDate" timestamp with time zone;`);
    await prisma.$executeRawUnsafe(`ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "subscriptionStartDate" timestamp with time zone;`);
    await prisma.$executeRawUnsafe(`ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "subscriptionEndDate" timestamp with time zone;`);
    await prisma.$executeRawUnsafe(`ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "isSubscribed" boolean DEFAULT false;`);
    console.log('Subscription database schema updated successfully!');
  } catch (error) {
    console.error('Error updating subscription columns in database:', error);
  } finally {
    await prisma.$disconnect();
  }
}

main();

