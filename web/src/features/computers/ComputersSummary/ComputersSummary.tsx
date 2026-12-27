import { requireAdministrator } from '@/services/auth';
import { type IComputerFilter, getComputers } from '@/services/computers';
import { ComputersSummaryView } from './ComputersSummaryView';

/** Takes the filter of the list so that both share one request. */
export async function ComputersSummary({
  filter,
}: {
  filter: IComputerFilter;
}) {
  await requireAdministrator();
  const { policyVersion, counts } = await getComputers(filter);

  return <ComputersSummaryView policyVersion={policyVersion} counts={counts} />;
}
