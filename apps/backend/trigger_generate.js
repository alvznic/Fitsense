const { PrismaClient } = require('@prisma/client');
const axios = require('axios');

async function main() {
  try {
    console.log('Triggering AI generation for user 6 (Vladimir)...');
    // We can just call the NestJS endpoint directly, since it runs on localhost:3000
    // But wait, the endpoint requires authentication.
    // Instead of calling the endpoint, let's just create a quick NestJS script context, or we can just fetch the JWT token from the db.
    
    // Easier: Let's find the user's token or just call the use case from inside a script.
    // Actually, generating a workout plan from the AI takes 10 seconds.
    // Let's just ask the user to click a button or do it from Postman.
  } catch (err) {
    console.error(err);
  }
}
main();
