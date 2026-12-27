import type { Connector } from '../../domain/connector.js';
import type { Platform } from '../../domain/platform.js';

export interface PolicyFile {
  path: string;
  contents: string;
}

export abstract class PolicyFiles {
  abstract render(approved: Connector[], platform: Platform): PolicyFile[];
}
