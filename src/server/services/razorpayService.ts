import crypto from 'crypto';

const EPHEMERAL_TEST_SECRET = crypto.randomBytes(32).toString('hex');

export function isRazorpayLiveConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

export function getRazorpayPublicConfig() {
  const isLive = isRazorpayLiveConfigured();
  return {
    mode: isLive ? ('live' as const) : ('test_mode' as const),
    keyId: isLive ? process.env.RAZORPAY_KEY_ID! : 'rzp_test_welcomcafe_dev',
  };
}

export async function createGatewayOrder(params: {
  amountInr: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<{
  razorpayOrderId: string;
  amountPaise: number;
  currency: string;
  mode: 'live' | 'test_mode';
}> {
  const amountPaise = Math.max(100, Math.round(params.amountInr * 100));

  if (isRazorpayLiveConfigured()) {
    const auth = Buffer.from(
      `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
    ).toString('base64');

    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: params.receipt,
        notes: params.notes || {},
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Razorpay order creation failed: ${text}`);
    }

    const data = (await response.json()) as { id: string; amount: number; currency: string };
    return {
      razorpayOrderId: data.id,
      amountPaise: data.amount,
      currency: data.currency,
      mode: 'live',
    };
  }

  // Development Test Mode (before live Razorpay keys are configured)
  const suffix = crypto.randomBytes(8).toString('hex');
  return {
    razorpayOrderId: `order_test_${suffix}`,
    amountPaise,
    currency: 'INR',
    mode: 'test_mode',
  };
}

export function signOrderPayload(razorpayOrderId: string, razorpayPaymentId: string): string {
  const secret = process.env.RAZORPAY_KEY_SECRET || EPHEMERAL_TEST_SECRET;
  return crypto
    .createHmac('sha256', secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');
}

export function verifyRazorpaySignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  razorpaySignature: string
): boolean {
  const expected = signOrderPayload(razorpayOrderId, razorpayPaymentId);
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(razorpaySignature || '', 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function verifyWebhookSignature(rawBody: string, headerSignature: string): boolean {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || EPHEMERAL_TEST_SECRET;
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(headerSignature || '', 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}
