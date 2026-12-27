import type { TComputerList } from '@/services/computers';

export interface IPolicyStatusViewProps {
  /** Undefined when the counts could not be loaded. */
  data?: Pick<TComputerList, 'policyVersion' | 'counts'>;
}
