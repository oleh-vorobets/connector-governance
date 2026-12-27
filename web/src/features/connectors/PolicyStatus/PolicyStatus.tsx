import { isBackendError } from '@/lib/api';
import { requireAdministrator } from '@/services/auth';
import { getComputers } from '@/services/computers';
import { PolicyStatusView } from './PolicyStatusView';

export async function PolicyStatus() {
  return <PolicyStatusView data={await readCounts()} />;
}

/** The connectors stay usable without the counts, so a failure is not an error here. */
async function readCounts() {
  try {
    await requireAdministrator();
    return await getComputers();
  } catch (error) {
    if (!isBackendError(error)) throw error;
    return undefined;
  }
}
