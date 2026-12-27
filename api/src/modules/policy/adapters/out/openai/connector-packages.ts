import type { ConnectorPackage } from './connector-package.js';
import catalog from './connector-packages.json' with { type: 'json' };
import { parseConnectorPackages } from './parse-connector-packages.js';

export function loadConnectorPackages(): ConnectorPackage[] {
  return parseConnectorPackages(catalog.connectors);
}
