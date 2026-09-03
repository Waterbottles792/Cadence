import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';

// /updates just redirects to dashboard which shows the update list
export default async function UpdatesPage() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');
  redirect('/dashboard');
}
