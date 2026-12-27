/** JSON's escapes are all valid in a TOML basic string. */
export function tomlString(value: string): string {
  return JSON.stringify(value);
}
