import { Suspense } from 'react';
import { AppShell } from '@/components/layouts/AppShell';
import { Account, AccountSkeleton } from '@/features/auth/Account';

export default function DashboardLayout({
  children,
}: LayoutProps<'/[locale]'>) {
  return (
    <AppShell
      account={
        <Suspense fallback={<AccountSkeleton />}>
          <Account />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  );
}
