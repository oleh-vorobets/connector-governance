import { requireAdministrator } from '@/services/auth';
import { getConnectors, getPolicy } from '@/services/policy';
import { ConnectorListView } from './ConnectorListView';
import { withPolicy } from './utils';

export async function ConnectorList() {
  await requireAdministrator();
  const [connectors, policy] = await Promise.all([
    getConnectors(),
    getPolicy(),
  ]);

  return (
    <ConnectorListView
      connectors={withPolicy(connectors, policy)}
      policyVersion={policy.version}
    />
  );
}
