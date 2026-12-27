import { ConnectorCatalog } from '../../src/modules/policy/application/ports/connector-catalog.js';
import type { Connector } from '../../src/modules/policy/domain/connector.js';

export class InMemoryConnectorCatalog extends ConnectorCatalog {
  private connectors: Connector[];

  constructor(connectors: Connector[]) {
    super();
    this.connectors = structuredClone(connectors);
  }

  all(): Promise<Connector[]> {
    return Promise.resolve(structuredClone(this.connectors));
  }

  rename(id: string, name: string): void {
    this.connectors = this.connectors.map((connector) =>
      connector.id === id ? { ...connector, name } : connector,
    );
  }

  remove(id: string): void {
    this.connectors = this.connectors.filter(
      (connector) => connector.id !== id,
    );
  }
}
