const axios = require('axios');
const { PrismaClient } = require('@prisma/client');

async function test() {
  const p = new PrismaClient();
  try {
    const user = await p.customers.findFirst({ orderBy: { id: 'desc' } });
    console.log("Found user:", user.id);
    
    // We need a token. Let's just mock the generate logic directly using the use-case if possible, 
    // OR we can generate a real JWT using the auth service, 
    // OR just fetch the endpoint if we have a token.
    // Instead of doing all that, let's just see what the server logged!
    // Since I can't read the server console easily, I will just create a script that calls the usecase directly!
  } catch (e) {
    console.error(e);
  } finally {
    await p.$disconnect();
  }
}
test();
