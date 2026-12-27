const MAX_CONNECTORS = 1000;

const isVersion = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0;

const isIdList = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.length <= MAX_CONNECTORS &&
  value.every((id) => typeof id === 'string' && id !== '');

/** Reads what the browser sent. Undefined when it is not a policy change. */
export function readPolicyChange(input: unknown) {
  if (typeof input !== 'object' || input === null) return undefined;
  const { basedOnVersion, approvedConnectorIds } = input as Record<
    string,
    unknown
  >;
  return isVersion(basedOnVersion) && isIdList(approvedConnectorIds)
    ? { basedOnVersion, approvedConnectorIds }
    : undefined;
}
