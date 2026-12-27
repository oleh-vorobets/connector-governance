import { useState, useTransition } from 'react';
import { publishChange } from './actions';
import type { IConnectorRow, TOutcome, TPublishResult } from './types';

/** After these the administrator can try again from the open review. */
export const staysInReview = (status: TOutcome['status'] | undefined) =>
  status === 'sessionEnded' || status === 'unavailable';

export function usePublishing(rows: IConnectorRow[], policyVersion: number) {
  const [isReviewing, setIsReviewing] = useState(false);
  const [outcome, setOutcome] = useState<TOutcome>();
  const [isPending, startTransition] = useTransition();

  const publish = () => {
    setOutcome(undefined);
    startTransition(async () => {
      const result = await send(rows, policyVersion);
      startTransition(() => {
        // What was dropped meanwhile says more than a conflict.
        setOutcome((current) =>
          staysInReview(result.status) ? result : (current ?? result),
        );
        setIsReviewing(staysInReview(result.status));
      });
    });
  };

  return {
    isReviewing,
    isPending,
    outcome,
    setOutcome,
    publish,
    openReview: () => {
      setOutcome(undefined);
      setIsReviewing(true);
    },
    closeReview: () => {
      setOutcome(undefined);
      setIsReviewing(false);
    },
  };
}

async function send(
  rows: IConnectorRow[],
  basedOnVersion: number,
): Promise<TPublishResult> {
  const approvedConnectorIds = rows
    .filter(({ wanted }) => wanted)
    .map(({ id }) => id);
  try {
    return await publishChange({ basedOnVersion, approvedConnectorIds });
  } catch (error) {
    // Also when the browser is offline: the error page would hide the review.
    console.error(error);
    return { status: 'unavailable' };
  }
}
