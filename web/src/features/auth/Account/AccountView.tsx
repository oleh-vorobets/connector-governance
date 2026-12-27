import { useTranslations } from 'next-intl';
import { Icon } from '@/components/ui/Icon';
import { SignOutForm } from './components/SignOutForm';

export function AccountView({ email }: { email?: string }) {
  const t = useTranslations('account');

  const domainStart = email?.lastIndexOf('@');

  return (
    <div className="flex flex-col gap-1 max-lg:border-t max-lg:border-line max-lg:pt-4 lg:min-w-0 lg:flex-row lg:items-center">
      {email && (
        <p className="px-3 text-sm text-muted break-words lg:px-2 lg:text-right lg:leading-tight">
          {email.slice(0, domainStart)}
          <wbr />
          {email.slice(domainStart)}
        </p>
      )}
      <SignOutForm>
        <button className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 font-medium whitespace-nowrap transition-colors hover:bg-band lg:min-h-10">
          <Icon name="signOut" className="lg:max-xl:hidden" />
          {t('signOut')}
        </button>
      </SignOutForm>
    </div>
  );
}

export function AccountSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col max-lg:h-29 max-lg:px-4 max-lg:border-t max-lg:border-line max-lg:pt-4 lg:h-10 lg:w-64 lg:justify-center"
    >
      <span className="h-3 w-3/5 animate-pulse rounded-md bg-ink/12 max-lg:mt-1" />
    </div>
  );
}
