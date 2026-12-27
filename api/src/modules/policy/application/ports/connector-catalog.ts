import type { Connector } from '../../domain/connector.js';

export abstract class ConnectorCatalog {
  abstract all(): Promise<Connector[]>;
}
