import { requireAdministrator } from '@/services/auth';
import { getHistory } from '@/services/history';
import { PolicyHistoryView } from './PolicyHistoryView';

export async function PolicyHistory() {
  await requireAdministrator();

  return <PolicyHistoryView entries={await getHistory()} />;
}
