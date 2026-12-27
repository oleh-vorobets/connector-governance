import { FakePublisherDirectory } from './fake-publisher-directory.js';
import { InMemoryConnectorCatalog } from './in-memory-connector-catalog.js';
import { InMemoryPolicyRepository } from './in-memory-policy-repository.js';
import { RecordingPolicyFiles } from './recording-policy-files.js';
import { sampleConnectors } from './sample-connectors.js';
import { SettableClock } from './settable-clock.js';

export function createPolicyPorts() {
  return {
    policies: new InMemoryPolicyRepository(),
    catalog: new InMemoryConnectorCatalog(sampleConnectors),
    publishers: new FakePublisherDirectory(),
    files: new RecordingPolicyFiles(),
    clock: new SettableClock(),
  };
}

export type PolicyPorts = ReturnType<typeof createPolicyPorts>;
