import {
  type AuthenticatedComputer,
  ComputerRepository,
  type Enrollment,
} from '../../src/modules/computers/application/ports/computer-repository.js';
import type { Computer } from '../../src/modules/computers/domain/computer.js';

const nothingApplied = {
  appliedVersion: null,
  appliedDigest: null,
  confirmedAt: null,
  failure: null,
};

/** Each method finishes its work before yielding, so updates never overlap. */
export class InMemoryComputerRepository extends ComputerRepository {
  private readonly computers = new Map<string, Computer>();
  private readonly credentialHashes = new Map<string, string>();

  enroll({ credentialHash, ...enrollment }: Enrollment): Promise<string> {
    const { machineId, name, platform, agentVersion } = enrollment;
    const known = [...this.computers.values()].find(
      (computer) => computer.machineId === machineId,
    );
    const computer: Computer = known
      ? { ...known, name, platform, agentVersion, ...nothingApplied }
      : {
          ...enrollment,
          ...nothingApplied,
          lastCheckInAt: null,
          restoredAt: null,
          reportedRestoredAt: null,
        };
    this.computers.set(computer.id, structuredClone(computer));
    this.credentialHashes.set(computer.id, credentialHash);
    return Promise.resolve(computer.id);
  }

  findIdByCredentialHash(hash: string): Promise<string | null> {
    const match = [...this.credentialHashes].find(
      ([, stored]) => stored === hash,
    );
    return Promise.resolve(match?.[0] ?? null);
  }

  update(
    { id, credentialHash }: AuthenticatedComputer,
    change: (computer: Computer) => Computer,
  ): Promise<Computer | null> {
    const computer = this.computers.get(id);
    if (!computer || this.credentialHashes.get(id) !== credentialHash) {
      return Promise.resolve(null);
    }
    const changed = change(structuredClone(computer));
    this.computers.set(id, structuredClone(changed));
    return Promise.resolve(structuredClone(changed));
  }

  findAll(): Promise<Computer[]> {
    return Promise.resolve(structuredClone([...this.computers.values()]));
  }

  remove(id: string): Promise<boolean> {
    this.credentialHashes.delete(id);
    return Promise.resolve(this.computers.delete(id));
  }
}
