import { auth } from '@clerk/nextjs/server';
import { db, updates, workspaces, recipients, deliveries } from '@/lib/db';
import { eq, and } from 'drizzle-orm';
import { requirePaid } from '@/lib/entitlement';
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return new Response('Unauthorized', { status: 401 });

  try {
    await requirePaid();
  } catch {
    return new Response('PAYWALL', { status: 402 });
  }

  const { id } = await params;

  const update = await db.query.updates.findFirst({ where: eq(updates.id, id) });
  if (!update) return new Response('Not found', { status: 404 });

  const ws = await db.query.workspaces.findFirst({
    where: and(eq(workspaces.id, update.workspaceId), eq(workspaces.clerkUserId, userId)),
  });
  if (!ws) return new Response('Forbidden', { status: 403 });

  if (update.status === 'sent') return new Response('Already sent', { status: 409 });
  if (!update.bodyHtml) return new Response('No content to send', { status: 400 });

  const recipientList = await db.query.recipients.findMany({
    where: and(eq(recipients.workspaceId, ws.id)),
  });

  const activeRecipients = recipientList.filter((r) => !r.unsubscribed);
  if (activeRecipients.length === 0) {
    return new Response('No active recipients', { status: 400 });
  }

  const fromName = process.env.EMAIL_FROM_NAME || ws.name;
  const fromDomain = process.env.EMAIL_FROM_DOMAIN || 'updates.example.com';
  const subject = update.subject || `${ws.name} — ${update.period} Update`;

  // Batch send via Resend; track each resendId for open tracking
  const results: Array<{ recipientId: string; resendId: string | null }> = [];

  for (const recipient of activeRecipients) {
    try {
      const { data } = await resend.emails.send({
        from: `${fromName} <noreply@${fromDomain}>`,
        replyTo: undefined, // TODO: set to founder's real email in settings
        to: [recipient.email],
        subject,
        html: update.bodyHtml,
      });
      results.push({ recipientId: recipient.id, resendId: data?.id ?? null });
    } catch {
      results.push({ recipientId: recipient.id, resendId: null });
    }
  }

  // Record deliveries
  if (results.length > 0) {
    await db.insert(deliveries).values(
      results.map((r) => ({
        updateId: update.id,
        recipientId: r.recipientId,
        resendId: r.resendId,
      })),
    );
  }

  await db.update(updates).set({ status: 'sent', sentAt: new Date() }).where(eq(updates.id, id));

  return new Response('ok', { status: 200 });
}
