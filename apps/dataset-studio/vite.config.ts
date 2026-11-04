import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'

function paymongoDevPlugin(): Plugin {
  return {
    name: 'paymongo-dev-middleware',
    configureServer(server) {
      server.middlewares.use('/api/paymongo/create-checkout', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end('Method Not Allowed');
          return;
        }

        let bodyStr = '';
        req.on('data', (chunk: any) => { bodyStr += chunk; });
        req.on('end', async () => {
          try {
            const body = bodyStr ? JSON.parse(bodyStr) : {};
            const isYearly = body.plan === 'YEARLY';
            const pricePhp = isYearly ? 2399 : 299;
            const amountInCentavos = pricePhp * 100;
            const planName = isYearly ? 'FitSense Pro Yearly' : 'FitSense Pro Monthly';

            const origin = req.headers.origin || 'http://localhost:5173';
            const successUrl = body.successUrl || `${origin}/?payment=success&route=customer&plan=${body.plan || 'MONTHLY'}`;
            const cancelUrl = body.cancelUrl || `${origin}/?payment=cancelled&route=customer`;

            let secretKey = process.env.PAYMONGO_SECRET_KEY || 'sk_test_bpM25J2nrV9J27o55mXgS3kW';
            if (secretKey.startsWith('PAYMONGO_SECRET_KEY=')) {
              secretKey = secretKey.substring('PAYMONGO_SECRET_KEY='.length);
            }
            secretKey = secretKey.replace(/^["']+|["']+$/g, '').trim() || 'sk_test_bpM25J2nrV9J27o55mXgS3kW';
            const authHeader = `Basic ${Buffer.from(secretKey + ':').toString('base64')}`;

            const response = await fetch('https://api.paymongo.com/v1/checkout_sessions', {
              method: 'POST',
              headers: {
                Authorization: authHeader,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                data: {
                  attributes: {
                    send_email_receipt: false,
                    show_description: true,
                    show_line_items: true,
                    line_items: [
                      {
                        currency: 'PHP',
                        amount: amountInCentavos,
                        name: planName,
                        quantity: 1,
                        description: `FitSense ${planName} Subscription`,
                      },
                    ],
                    payment_method_types: ['card', 'gcash', 'paymaya', 'grab_pay', 'dob'],
                    description: `FitSense ${planName} Subscription`,
                    success_url: successUrl,
                    cancel_url: cancelUrl,
                  },
                },
              }),
            });

            const data: any = await response.json();
            const checkoutUrl = data?.data?.attributes?.checkout_url;
            const sessionId = data?.data?.id;

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ checkoutUrl, sessionId, amount: pricePhp, currency: 'PHP' }));
          } catch (err: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: err.message }));
          }
        });
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), paymongoDevPlugin()],
  server: {
    port: 5173,
    host: true,
    hmr: {
      protocol: 'ws',
      host: 'localhost',
      clientPort: 5173,
    },
  },
})
