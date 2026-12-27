import type { Computer } from './computer.js';

export const COMPUTER_STATUSES = [
  'confirmed',
  'outstanding',
  'failed',
  'silent',
] as const;
export type ComputerStatus = (typeof COMPUTER_STATUSES)[number];

const SILENT_AFTER_MS = 24 * 60 * 60 * 1000;

export function statusOf(
  computer: Computer,
  currentDigest: string,
  now: Date,
): ComputerStatus {
  const lastContact = computer.lastCheckInAt ?? computer.enrolledAt;
  if (now.getTime() - lastContact.getTime() >= SILENT_AFTER_MS) return 'silent';
  if (computer.failure) return 'failed';
  return computer.appliedDigest === currentDigest ? 'confirmed' : 'outstanding';
}
