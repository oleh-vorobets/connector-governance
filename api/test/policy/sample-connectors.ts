import type { Connector } from '../../src/modules/policy/domain/connector.js';

function sampleConnector(id: string, name: string): Connector {
  return {
    id,
    name,
    publisher: `${name} Inc.`,
    category: 'Productivity',
    summary: `Work with ${name}`,
    address: `https://${id}.example.test/mcp`,
  };
}

export const slack = sampleConnector('slack', 'Slack');
export const figma = sampleConnector('figma', 'Figma');
export const canva = sampleConnector('canva', 'Canva');
export const notion = sampleConnector('notion', 'Notion');
export const linear = sampleConnector('linear', 'Linear');

export const sampleConnectors = [slack, figma, canva, notion, linear];
