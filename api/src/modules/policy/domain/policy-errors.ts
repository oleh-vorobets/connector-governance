export class PolicyVersionConflictError extends Error {
  constructor() {
    super('The policy has changed since the version this one is based on');
  }
}

export class UnknownConnectorError extends Error {
  constructor(ids: string[]) {
    super(`Not in the catalog: ${ids.join(', ')}`);
  }
}

export class NothingToPublishError extends Error {
  constructor() {
    super('These connectors are already the approved ones');
  }
}
