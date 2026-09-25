/**
 * FitSense DB Health Check Script
 * Run from: apps/backend/
 * Command:  node db-check.js
 */

const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

// Read DATABASE_URL from .env in the same directory
function getDbUrl() {
  try {
    const envFile = fs.readFileSync(path.join(__dirname, '.env'), 'utf8');
    for (const line of envFile.split('\n')) {
      const trimmed = line.trim();
      if (trimmed.startsWith('DATABASE_URL=')) {
        // Remove the key, then strip surrounding quotes
        let val = trimmed.slice('DATABASE_URL='.length);
        if ((val.startsWith('"') && val.endsWith('"')) ||
            (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        return val;
      }
    }
  } catch (e) {
    console.error('Could not read .env:', e.message);
  }
  return process.env.DATABASE_URL;
}

const prisma = new PrismaClient({
  datasources: { db: { url: getDbUrl() } },
  log: [],
});

const LINE = '─'.repeat(60);
const BOLD   = s => `\x1b[1m${s}\x1b[0m`;
const GREEN  = s => `\x1b[32m${s}\x1b[0m`;
const YELLOW = s => `\x1b[33m${s}\x1b[0m`;
const RED    = s => `\x1b[31m${s}\x1b[0m`;
const CYAN   = s => `\x1b[36m${s}\x1b[0m`;

async function main() {
  console.log('\n' + BOLD(CYAN('🏋️  FitSense Database Health Check')));
  console.log(LINE);

  // 1. Basic Counts
  console.log(BOLD('\n📊 Overview'));
  const [userCount, customerCount, sessionCount, planCount] = await Promise.all([
    prisma.user.count(),
    prisma.customers.count(),
    prisma.workoutSession.count(),
    prisma.workoutPlan.count(),
  ]);
  console.log(`  Total User accounts:        ${BOLD(GREEN(userCount))}`);
  console.log(`  Total Customer profiles:    ${BOLD(GREEN(customerCount))}`);
  console.log(`  Total Workout Plans:        ${BOLD(GREEN(planCount))}`);
  console.log(`  Total Workout Sessions:     ${BOLD(GREEN(sessionCount))}`);

  // 2. All Users
  console.log(BOLD('\n👤 All Registered Users'));
  console.log(LINE);
  const users = await prisma.user.findMany({
    include: { customers: true, admin: true },
    orderBy: { createdAt: 'desc' },
  });

  if (users.length === 0) {
    console.log(YELLOW('  No users registered yet.'));
  } else {
    users.forEach((u, i) => {
      const isAdmin = u.admin?.length > 0;
      const c = u.customers?.[0];
      const a = u.admin?.[0];
      const name = c ? `${c.firstName} ${c.lastName}` : a ? `${a.firstName} ${a.lastName}` : 'No profile';
      const role = isAdmin ? RED('[ADMIN]') : GREEN('[USER]');
      const onboarded = c?.gender ? '✅ Onboarded' : '⏳ Not onboarded';
      console.log(`  ${i + 1}. ${BOLD(name)} ${role}`);
      console.log(`     Email:    ${u.email}  |  Provider: ${u.provider}`);
      console.log(`     Joined:   ${u.createdAt.toLocaleDateString()}`);
      if (c) {
        console.log(`     Status:   ${onboarded} | Goal: ${c.goal || '—'} | Level: ${c.fitnessLevel ?? '—'}`);
      }
      console.log();
    });
  }

  // 3. Recent Sessions
  console.log(BOLD('🏃 Recent Workout Sessions (last 10)'));
  console.log(LINE);
  const sessions = await prisma.workoutSession.findMany({
    take: 10,
    orderBy: { completedAt: 'desc' },
    include: {
      customer: { select: { firstName: true, lastName: true } },
      workoutPlan: { select: { name: true } },
    },
  });

  if (sessions.length === 0) {
    console.log(YELLOW('  No workout sessions recorded yet.'));
  } else {
    sessions.forEach((s, i) => {
      const name = `${s.customer.firstName} ${s.customer.lastName}`;
      const acc  = s.averageAccuracy >= 90 ? GREEN(`${s.averageAccuracy}%`)
                 : s.averageAccuracy >= 70 ? YELLOW(`${s.averageAccuracy}%`)
                 : RED(`${s.averageAccuracy}%`);
      console.log(`  ${i + 1}. ${BOLD(name)} — ${s.name}`);
      console.log(`     Accuracy: ${acc}  |  ${Math.round(s.durationSecs / 60)} min  |  ${s.energyKcal} kcal`);
      console.log(`     Completed: ${s.completedAt.toLocaleString()}`);
      console.log();
    });
  }

  // 4. Summary Stats
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const [activeGroups, avgAcc] = await Promise.all([
    prisma.workoutSession.groupBy({ by: ['customerId'], where: { completedAt: { gte: thirtyDaysAgo } } }),
    prisma.workoutSession.aggregate({ _avg: { averageAccuracy: true } }),
  ]);

  console.log(BOLD('📈 Summary'));
  console.log(LINE);
  console.log(`  Active users (last 30 days):  ${BOLD(GREEN(activeGroups.length))}`);
  console.log(`  Overall avg form accuracy:    ${BOLD(GREEN(Math.round(avgAcc._avg.averageAccuracy ?? 0) + '%'))}`);
  console.log('\n' + LINE);
  console.log(GREEN('✅ Supabase connection successful!'));
  console.log(LINE + '\n');
}

main()
  .catch(e => {
    console.error(RED('\n❌ Database connection FAILED:'));
    console.error(e.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
