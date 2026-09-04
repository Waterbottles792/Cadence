import { auth } from '@clerk/nextjs/server';
import { db, updates, workspaces, recipients, deliveries } from '@/lib/db';
import { eq, and, inArray } from 'drizzle-orm';
import { getEntitlement, FREE_SEND_LIMIT } from '@/lib/entitlement';
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return new Response('Unauthorized', { status: 401 });

  const entitlement = await getEntitlement();
  if (!entitlement.active) return new Response('PAYWALL', { status: 402 });

  // Free early-adopter tier: allow only FREE_SEND_LIMIT sends total.
  if (entitlement.earlyAdopter) {
    const myWorkspaces = await db.query.workspaces.findMany({
      where: eq(workspaces.clerkUserId, userId),
      columns: { id: true },
    });
    const wsIds = myWorkspaces.map((w) => w.id);
    const sent = wsIds.length
      ? await db.query.updates.findMany({
          where: and(inArray(updates.workspaceId, wsIds), eq(updates.status, 'sent')),
          columns: { id: true },
          limit: FREE_SEND_LIMIT + 1,
        })
      : [];
    if (sent.length >= FREE_SEND_LIMIT) {
      return new Response('FREE_SEND_LIMIT', { status: 402 });
    }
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
  const domain = process.env.EMAIL_FROM_DOMAIN;
  // Use a verified custom domain if one is configured; otherwise fall back to
  // Resend's shared testing sender, which needs no domain verification. Note:
  // onboarding@resend.dev only delivers to the email that owns the Resend key.
  const isRealDomain = !!domain && !/example|yourdomain/i.test(domain);
  const from = isRealDomain
    ? `${fromName} <noreply@${domain}>`
    : `${fromName} <onboarding@resend.dev>`;
  const subject = update.subject || `${ws.name} — ${update.period} Update`;

  // Batch send via Resend; track each resendId for open tracking
  const results: Array<{ recipientId: string; resendId: string | null }> = [];
  const errors: string[] = [];

  for (const recipient of activeRecipients) {
    try {
      const { data, error } = await resend.emails.send({
        from,
        replyTo: undefined, // TODO: set to founder's real email in settings
        to: [recipient.email],
        subject,
        html: update.bodyHtml,
      });
      if (error) {
        errors.push(`${recipient.email}: ${error.message}`);
        results.push({ recipientId: recipient.id, resendId: null });
      } else {
        results.push({ recipientId: recipient.id, resendId: data?.id ?? null });
      }
    } catch (e) {
      errors.push(`${recipient.email}: ${e instanceof Error ? e.message : 'send failed'}`);
      results.push({ recipientId: recipient.id, resendId: null });
    }
  }

  const sentCount = results.filter((r) => r.resendId).length;

  // If every send failed, don't mark the update as sent — surface why.
  if (sentCount === 0) {
    return Response.json(
      { error: 'All sends failed', details: errors },
      { status: 502 },
    );
  }

  // Record deliveries
  await db.insert(deliveries).values(
    results.map((r) => ({
      updateId: update.id,
      recipientId: r.recipientId,
      resendId: r.resendId,
    })),
  );

  await db.update(updates).set({ status: 'sent', sentAt: new Date() }).where(eq(updates.id, id));

  return Response.json({ sent: sentCount, failed: errors.length, errors });
}
