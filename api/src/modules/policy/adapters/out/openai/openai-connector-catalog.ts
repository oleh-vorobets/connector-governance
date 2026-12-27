import { ConnectorCatalog } from '../../../application/ports/connector-catalog.js';
import type { Connector } from '../../../domain/connector.js';
import type { ConnectorPackage } from './connector-package.js';

export class OpenAiConnectorCatalog extends ConnectorCatalog {
  private readonly connectors: Connector[];

  constructor(packages: ConnectorPackage[]) {
    super();
    this.connectors = packages.map(
      ({ id, name, publisher, category, summary, servers }) => ({
        id,
        name,
        publisher,
        category,
        summary,
        address: servers[0]?.url ?? '',
      }),
    );
  }

  all(): Promise<Connector[]> {
    return Promise.resolve([...this.connectors]);
  }
}
