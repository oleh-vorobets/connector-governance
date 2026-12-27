'use client';

import {
  ErrorMessage,
  type IErrorMessageProps,
} from '@/components/common/ErrorMessage';

export default function ErrorPage(props: IErrorMessageProps) {
  return (
    <main className="page-grid">
      <ErrorMessage {...props} />
    </main>
  );
}
