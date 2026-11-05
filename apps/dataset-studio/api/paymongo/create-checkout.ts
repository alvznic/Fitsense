export default async function handler(req: any, res: any) {
  // CORS configuration for any origin
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization, Bypass-Tunnel-Reminder'
  );

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method === 'GET') {
    return res.status(200).json({
      status: 'ok',
      service: 'FitSense PayMongo Checkout API',
      timestamp: new Date().toISOString(),
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body || '{}');
      } catch {
        body = {};
      }
    } else if (!body) {
      body = {};
    }

    const plan = (body.plan || 'MONTHLY').toUpperCase();
    const isYearly = plan === 'YEARLY';
    const pricePhp = isYearly ? 2399 : 299;
    const amountInCentavos = pricePhp * 100;
    const planName = isYearly ? 'FitSense Pro Yearly' : 'FitSense Pro Monthly';

    let secretKey = process.env.PAYMONGO_SECRET_KEY || 'sk_test_bpM25J2nrV9J27o55mXgS3kW';
    if (secretKey.startsWith('PAYMONGO_SECRET_KEY=')) {
      secretKey = secretKey.substring('PAYMONGO_SECRET_KEY='.length);
    }
    secretKey = secretKey.replace(/^["']+|["']+$/g, '').trim() || 'sk_test_bpM25J2nrV9J27o55mXgS3kW';

    const authHeader = `Basic ${Buffer.from(secretKey + ':').toString('base64')}`;

    const host = req.headers['x-forwarded-host'] || req.headers.host || 'fitsenseweb.vercel.app';
    const proto = req.headers['x-forwarded-proto'] || 'https';
    const origin = `${proto}://${host}`;

    const successUrl = body.successUrl || `${origin}/?payment=success&route=customer&plan=${plan}`;
    const cancelUrl = body.cancelUrl || `${origin}/?payment=cancelled&route=customer`;

    const paymongoRes = await fetch('https://api.paymongo.com/v1/checkout_sessions', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        data: {
          attributes: {
            billing: {
              name: body.name || 'FitSense Athlete',
              email: body.email || 'athlete@fitsense.com',
            },
            send_email_receipt: true,
            show_description: true,
            show_line_items: true,
            line_items: [
              {
                currency: 'PHP',
                amount: amountInCentavos,
                name: planName,
                quantity: 1,
                description: isYearly
                  ? '1 Year Full Access to FitSense AI Pose Tracking & Adaptive Workouts (Save 33%)'
                  : '1 Month Full Access to FitSense AI Pose Tracking & Adaptive Workouts',
              },
            ],
            payment_method_types: ['card', 'gcash', 'paymaya', 'grab_pay', 'dob'],
            description: `FitSense ${planName} Subscription`,
            success_url: successUrl,
            cancel_url: cancelUrl,
            metadata: {
              userId: String(body.userId || ''),
              plan,
            },
          },
        },
      }),
    });

    const data: any = await paymongoRes.json();
    if (data.data?.attributes?.checkout_url) {
      return res.status(200).json({
        checkoutUrl: data.data.attributes.checkout_url,
        sessionId: data.data.id,
      });
    }

    return res.status(400).json({
      message: 'PayMongo failed to create session',
      details: data,
    });
  } catch (err: any) {
    return res.status(500).json({
      message: err.message || 'Server Error',
    });
  }
}
