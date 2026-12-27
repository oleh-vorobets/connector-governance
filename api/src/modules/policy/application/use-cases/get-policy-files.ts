import type { Connector } from '../../domain/connector.js';
import type { Platform } from '../../domain/platform.js';
import type { ConnectorCatalog } from '../ports/connector-catalog.js';
import type { PolicyFile, PolicyFiles } from '../ports/policy-files.js';
import type { PolicyRepository } from '../ports/policy-repository.js';

export interface PolicyPackage {
  /** SHA-256 of the exact files, in lowercase hex. */
  digest: string;
  files: PolicyFile[];
}

type PolicyPackages = Record<Platform, PolicyPackage>;

export class GetPolicyFiles {
  /** Every check-in asks for the files, and they change only with the connectors. */
  private latest?: { connectors: string; packages: Promise<PolicyPackages> };

  constructor(
    private readonly policies: PolicyRepository,
    private readonly catalog: ConnectorCatalog,
    private readonly files: PolicyFiles,
  ) {}

  async execute(): Promise<{ version: number; packages: PolicyPackages }> {
    const [policy, catalog] = await Promise.all([
      this.policies.findCurrent(),
      this.catalog.all(),
    ]);
    const byId = new Map(catalog.map((found) => [found.id, found]));
    const approved = (policy?.approvedConnectorIds ?? []).flatMap(
      (id) => byId.get(id) ?? [],
    );
    return {
      version: policy?.version ?? 0,
      packages: await this.packagesFor(approved),
    };
  }

  private packagesFor(approved: Connector[]): Promise<PolicyPackages> {
    const connectors = JSON.stringify(approved);
    if (this.latest?.connectors !== connectors) {
      // Kept while still pending, so simultaneous check-ins share the work.
      this.latest = { connectors, packages: this.packAll(approved) };
    }
    return this.latest.packages;
  }

  private async packAll(approved: Connector[]): Promise<PolicyPackages> {
    const [windows, macos, linux] = await Promise.all([
      this.pack(approved, 'windows'),
      this.pack(approved, 'macos'),
      this.pack(approved, 'linux'),
    ]);
    return { windows, macos, linux };
  }

  private async pack(
    approved: Connector[],
    platform: Platform,
  ): Promise<PolicyPackage> {
    const files = this.files.render(approved, platform);
    return { digest: await digestOf(files), files };
  }
}

async function digestOf(files: PolicyFile[]): Promise<string> {
  // JSON keeps paths and contents apart, which joining them would not.
  const pairs = files.map(({ path, contents }) => [path, contents]);
  const bytes = new TextEncoder().encode(JSON.stringify(pairs));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Buffer.from(digest).toString('hex');
}
