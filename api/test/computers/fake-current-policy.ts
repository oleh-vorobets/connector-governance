import { createHash } from 'node:crypto';
import {
  CurrentPolicy,
  type DeliverablePolicy,
  type PolicyPackage,
} from '../../src/modules/computers/application/ports/current-policy.js';
import type { Platform } from '../../src/modules/computers/domain/computer.js';

export class FakeCurrentPolicy extends CurrentPolicy {
  private version = 0;
  private edition = '';

  publish(version: number): void {
    this.version = version;
  }

  /** Gives every platform other files under the same version. */
  changeFiles(edition = 'changed'): void {
    this.edition = ` (${edition})`;
  }

  digestFor(platform: Platform): string {
    return this.packageFor(platform).digest;
  }

  get(): Promise<DeliverablePolicy> {
    return Promise.resolve({
      version: this.version,
      packages: {
        windows: this.packageFor('windows'),
        macos: this.packageFor('macos'),
        linux: this.packageFor('linux'),
      },
    });
  }

  private packageFor(platform: Platform): PolicyPackage {
    const contents = `policy ${this.version} for ${platform}${this.edition}`;
    return {
      digest: createHash('sha256').update(contents).digest('hex'),
      files: [{ path: 'requirements.toml', contents }],
    };
  }
}
