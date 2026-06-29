const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
p.workout.findFirst({orderBy: {id: 'desc'}}).then(w => console.log(JSON.stringify(w, null, 2))).finally(() => p.$disconnect());
