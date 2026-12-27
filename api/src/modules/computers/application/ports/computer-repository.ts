import type { Computer, Platform } from '../../domain/computer.js';

export interface Enrollment {
  /** Used only when the machine is new. */
  id: string;
  machineId: string;
  name: string;
  platform: Platform;
  agentVersion: string;
  credentialHash: string;
  /** Used only when the machine is new. */
  enrolledAt: Date;
}

export interface AuthenticatedComputer {
  id: string;
  /** Of the credential the computer used, which an enrollment can replace at any moment. */
  credentialHash: string;
}

export abstract class ComputerRepository {
  /** Adds the machine, or updates the details and credential of a known one and forgets what it applied. Resolves to the computer's id. */
  abstract enroll(enrollment: Enrollment): Promise<string>;

  abstract findIdByCredentialHash(hash: string): Promise<string | null>;

  /** Applies the change while no other update or enrollment of this computer can run. Resolves to the changed computer, or null when the computer or this credential no longer exists. */
  abstract update(
    computer: AuthenticatedComputer,
    change: (computer: Computer) => Computer,
  ): Promise<Computer | null>;

  abstract findAll(): Promise<Computer[]>;

  /** Resolves to false when it does not exist. */
  abstract remove(id: string): Promise<boolean>;
}
