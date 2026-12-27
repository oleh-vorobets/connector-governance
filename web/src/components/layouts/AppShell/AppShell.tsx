import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { LanguageSwitch } from '@/components/common/LanguageSwitch';
import { Icon } from '@/components/ui/Icon';
import { NavLink } from './components/NavLink';
import { PageFrame } from './components/PageFrame';
import { ShellMenu } from './components/ShellMenu';

/** Between these widths the bar has room for the words only. */
const iconStyle = 'lg:max-xl:hidden';

interface IAppShellProps {
  /** The signed-in administrator, shown at the end of the bar. */
  account: ReactNode;
  children: ReactNode;
}

export function AppShell({ account, children }: IAppShellProps) {
  const t = useTranslations('shell');

  return (
    <PageFrame
      bar={
        <ShellMenu label={t('menu')}>
          <nav
            aria-label={t('navigation')}
            className="flex flex-col gap-1 lg:flex-row"
          >
            <NavLink
              href="/"
              icon={<Icon name="connectors" className={iconStyle} />}
            >
              {t('connectors')}
            </NavLink>
            <NavLink
              href="/computers"
              icon={<Icon name="computers" className={iconStyle} />}
            >
              {t('computers')}
            </NavLink>
            <NavLink
              href="/history"
              icon={<Icon name="history" className={iconStyle} />}
            >
              {t('history')}
            </NavLink>
          </nav>
          <div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-center lg:gap-3">
            <div className="max-lg:px-2">
              <LanguageSwitch label={t('language')} />
            </div>
            {account}
          </div>
        </ShellMenu>
      }
    >
      {children}
    </PageFrame>
  );
}
