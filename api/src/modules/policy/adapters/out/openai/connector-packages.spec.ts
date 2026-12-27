import { readFileSync } from 'node:fs';
import { loadConnectorPackages } from './connector-packages.js';

describe('the shipped catalog', () => {
  it('holds the expected connectors, each once, sorted by id', () => {
    const ids = loadConnectorPackages().map(({ id }) => id);

    expect(ids).toEqual([...new Set(ids)].sort());
    expect(ids).toEqual(
      expect.arrayContaining(['slack', 'figma', 'canva', 'notion', 'linear']),
    );
    expect(ids).not.toContain('github');
  });

  it('carries no client secret', () => {
    const file = new URL('./connector-packages.json', import.meta.url);

    expect(readFileSync(file, 'utf8')).not.toContain('client_secret');
  });
});
