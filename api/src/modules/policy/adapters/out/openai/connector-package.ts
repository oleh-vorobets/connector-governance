export interface ConnectorServer {
  name: string;
  url: string;
  oauth?: { client_id: string };
  oauth_resource?: string;
}

/** What OpenAI publishes about a connector, reduced to what we offer. */
export interface ConnectorPackage {
  id: string;
  /** Rises when the servers change. */
  version: number;
  name: string;
  publisher: string;
  category: string;
  summary: string;
  servers: ConnectorServer[];
}
