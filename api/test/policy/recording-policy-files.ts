import {
  type PolicyFile,
  PolicyFiles,
} from '../../src/modules/policy/application/ports/policy-files.js';
import type { Connector } from '../../src/modules/policy/domain/connector.js';
import type { Platform } from '../../src/modules/policy/domain/platform.js';

/** Writes down everything it was given, so other input means other files. */
export class RecordingPolicyFiles extends PolicyFiles {
  readonly renderedFor: Platform[] = [];

  render(approved: Connector[], platform: Platform): PolicyFile[] {
    this.renderedFor.push(platform);
    return [
      { path: 'rules.json', contents: JSON.stringify(approved) },
      { path: 'platform.txt', contents: platform },
    ];
  }
}
