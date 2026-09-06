import { db, deliveries } from '@/lib/db';
import { and, eq, isNull } from 'drizzle-orm';
import { createHmac } from 'crypto';

function verifyResendSignature(payload: string, signature: string | null, secret: string) {
  if (!signature) throw new Error('Missing signature');
  const expected = createHmac('sha256', secret).update(payload).digest('hex');
  if (expected !== signature) throw new Error('Invalid signature');
}

export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get('resend-signature');

  try {
    verifyResendSignature(raw, signature, process.env.RESEND_WEBHOOK_SECRET!);
  } catch {
    return new Response('Invalid signature', { status: 400 });
  }

  const event = JSON.parse(raw);

  if (event.type === 'email.opened') {
    const resendId = event.data?.email_id as string | undefined;
    if (resendId) {
      // Opens fire on every view; only stamp the FIRST open so openedAt reflects
      // when the recipient first read it.
      await db
        .update(deliveries)
        .set({ openedAt: new Date() })
        .where(and(eq(deliveries.resendId, resendId), isNull(deliveries.openedAt)));
    }
  }

  if (event.type === 'email.bounced') {
    const resendId = event.data?.email_id as string | undefined;
    if (resendId) {
      await db
        .update(deliveries)
        .set({ bounced: true })
        .where(eq(deliveries.resendId, resendId));
    }
  }

  return new Response('ok', { status: 200 });
}
