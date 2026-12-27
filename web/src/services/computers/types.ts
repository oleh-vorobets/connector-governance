import type { components } from '../schema';

export type TComputerList = components['schemas']['ComputersResponseDto'];
export type TComputer = components['schemas']['ComputerDto'];
export type TComputerStatus = TComputer['status'];

export interface IComputerFilter {
  status?: TComputerStatus;
  /** Part of the name. */
  search?: string;
}
