import type { Platform } from '../../domain/computer.js';

export interface PolicyPackage {
  /** SHA-256 of the exact files. */
  digest: string;
  files: { path: string; contents: string }[];
}

export interface DeliverablePolicy {
  version: number;
  packages: Record<Platform, PolicyPackage>;
}

export abstract class CurrentPolicy {
  abstract get(): Promise<DeliverablePolicy>;
}
