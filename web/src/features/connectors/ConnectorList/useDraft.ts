import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type { TConnector } from '@/services/policy';
import type { IConnectorRow, IDraftChoice, TDraft } from './types';

// The tab's storage, so that signing in again, another page, or the other
// language does not lose the draft.
const STORAGE_KEY = 'connectors.draft';
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const read = () => sessionStorage.getItem(STORAGE_KEY);

function write(changes: IConnectorRow[]) {
  const draft: TDraft = Object.fromEntries(
    changes.map(({ id, wanted, changedAt }) => [id, { wanted, changedAt }]),
  );
  if (changes.length > 0)
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  else sessionStorage.removeItem(STORAGE_KEY);
  listeners.forEach((listener) => listener());
}

/** Before `changedAt` was stored with it, a choice was only a boolean. */
function readChoice(
  draft: Partial<Record<string, IDraftChoice | boolean>>,
  id: string,
) {
  const choice = draft[id];
  return typeof choice === 'object' ? choice : undefined;
}

function applyDraft(connectors: TConnector[], draft: TDraft) {
  const superseded: string[] = [];
  const rows = connectors.map((connector): IConnectorRow => {
    const { id, name, approved, changedAt } = connector;
    const choice = readChoice(draft, id);
    const isCurrent = choice?.changedAt === changedAt;
    if (choice && !isCurrent && choice.wanted !== approved)
      superseded.push(name);
    return {
      ...connector,
      wanted: choice && isCurrent ? choice.wanted : approved,
    };
  });
  return { rows, superseded };
}

const changed = (rows: IConnectorRow[]) =>
  rows.filter(({ wanted, approved }) => wanted !== approved);

export function useDraft(connectors: TConnector[]) {
  const stored = useSyncExternalStore(subscribe, read, () => null);
  const draft = useMemo(() => JSON.parse(stored ?? '{}') as TDraft, [stored]);
  const { rows, superseded } = useMemo(
    () => applyDraft(connectors, draft),
    [connectors, draft],
  );
  const changes = useMemo(() => changed(rows), [rows]);

  // A choice that is superseded or that the policy already contains must not come back when a later
  // policy differs again.
  useEffect(() => {
    if (Object.keys(draft).length > changes.length) write(changes);
  }, [draft, changes]);

  return {
    rows,
    changes,
    /** Names of connectors whose choice is dropped after this render. */
    superseded,
    toggle: (id: string) =>
      write(
        changed(
          rows.map((row) =>
            row.id === id ? { ...row, wanted: !row.wanted } : row,
          ),
        ),
      ),
    discard: () => write([]),
  };
}
