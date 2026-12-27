export interface Policy {
  version: number;
  publishedAt: Date | null;
  publishedBy: string | null;
  approvedConnectorIds: string[];
}

export function unpublishedPolicy(): Policy {
  return {
    version: 0,
    publishedAt: null,
    publishedBy: null,
    approvedConnectorIds: [],
  };
}
