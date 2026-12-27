'use client';

import { useEffect, useRef } from 'react';
import { TimeZoneNote } from '@/components/common/DateTime';
import { ConnectorTable } from './components/ConnectorTable';
import { DraftBar } from './components/DraftBar';
import { ListToolbar } from './components/ListToolbar';
import { NoMatch } from './components/NoMatch';
import { PublishedMessage } from './components/PublishedMessage';
import { ReviewDialog } from './components/ReviewDialog';
import type { IConnectorListViewProps } from './types';
import { useDraft } from './useDraft';
import { useListFilter } from './useListFilter';
import { usePublishing } from './usePublishing';

export function ConnectorListView({
  connectors,
  policyVersion,
}: IConnectorListViewProps) {
  const { rows, changes, superseded, toggle, discard } = useDraft(connectors);
  const filter = useListFilter(rows);
  const publishing = usePublishing(rows, policyVersion);
  const { outcome, setOutcome } = publishing;
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (superseded.length > 0)
      setOutcome({ status: 'superseded', names: superseded });
  }, [superseded, setOutcome]);

  // The button that had the focus is gone together with the last change.
  const isBarGone =
    changes.length === 0 &&
    (outcome?.status === 'discarded' ||
      outcome?.status === 'conflict' ||
      outcome?.status === 'superseded');
  useEffect(() => {
    const focused = document.activeElement;
    const isFocusLost = focused === document.body || focused?.closest('dialog');
    if (isBarGone && isFocusLost)
      listRef.current?.focus({ preventScroll: true });
  }, [isBarGone]);

  // A notice makes the bar taller, and a focused switch must not end up behind it.
  return (
    <div className="flex flex-col gap-4 has-[[role=alert]]:[&_table_button]:scroll-mb-56 max-sm:has-[[role=alert]]:[&_table_button]:scroll-mb-96">
      {outcome?.status === 'published' && (
        <PublishedMessage version={outcome.version} />
      )}
      <ListToolbar
        searchRef={searchRef}
        search={filter.search}
        state={filter.state}
        shown={filter.shown.length}
        total={rows.length}
        onSearch={filter.changeSearch}
        onState={filter.changeState}
      />
      <div
        ref={listRef}
        tabIndex={-1}
        className="outline-none [&_button]:scroll-mt-14 [&_button]:scroll-mb-28 max-sm:[&_button]:scroll-mb-40"
      >
        {filter.shown.length > 0 ? (
          <ConnectorTable
            rows={filter.shown}
            onToggle={(id) => {
              setOutcome(undefined);
              toggle(id);
            }}
          />
        ) : (
          <NoMatch
            onClear={() => {
              filter.clear();
              searchRef.current?.focus();
            }}
          />
        )}
      </div>
      <TimeZoneNote />
      <DraftBar
        count={changes.length}
        outcome={outcome}
        onReview={publishing.openReview}
        onDiscard={() => {
          discard();
          setOutcome({ status: 'discarded' });
        }}
      />
      <ReviewDialog
        open={publishing.isReviewing}
        pending={publishing.isPending}
        changes={changes}
        outcome={outcome}
        onPublish={publishing.publish}
        onClose={publishing.closeReview}
      />
    </div>
  );
}
