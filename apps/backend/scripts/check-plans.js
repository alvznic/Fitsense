const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const plans = await prisma.workoutPlan.findMany({
    include: {
      exercises: true,
      customer: { select: { id: true, firstName: true, lastName: true } }
    }
  });

  console.log('Total Workout Plans:', plans.length);
  plans.forEach(p => {
    const cust = p.customer ? `${p.customer.firstName} ${p.customer.lastName} (ID: ${p.customer.id})` : 'No customer';
    console.log(`Plan #${p.id} | Name: "${p.name}" | Day: ${p.day} | Customer: ${cust} | Exercises (${p.exercises.length}): ${p.exercises.map(e => e.name).join(', ')}`);
  });
}

main().catch(console.error).finally(() => prisma.$disconnect());
