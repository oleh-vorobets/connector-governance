'use client';

import type { ReactNode } from 'react';
import { signOut } from '../actions';

/** Leaves nothing in the tab, such as a draft, for the next person. */
export function SignOutForm({ children }: { children: ReactNode }) {
  const handleSignOut = () => {
    sessionStorage.clear();
    return signOut();
  };

  return <form action={handleSignOut}>{children}</form>;
}
