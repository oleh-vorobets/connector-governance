import { isBackendError } from '@/lib/api';
import { requireAdministrator } from '@/services/auth';
import { AccountView } from './AccountView';

export async function Account() {
  return <AccountView email={await readEmail()} />;
}

/** The rail stays usable without the email, so an unreachable API is not an error here. */
async function readEmail() {
  try {
    return (await requireAdministrator()).email;
  } catch (error) {
    if (!isBackendError(error)) throw error;
    return undefined;
  }
}
