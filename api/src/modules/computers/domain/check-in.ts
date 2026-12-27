import type { CheckInFailure, Computer } from './computer.js';

export interface CheckInReport {
  agentVersion: string;
  name: string;
  appliedVersion: number | null;
  appliedDigest: string | null;
  failure: CheckInFailure | null;
  restoredAt: Date | null;
}

export function recordCheckIn(
  computer: Computer,
  report: CheckInReport,
  now: Date,
): Computer {
  return {
    ...computer,
    name: report.name,
    agentVersion: report.agentVersion,
    appliedVersion: report.appliedVersion,
    appliedDigest: report.appliedDigest,
    confirmedAt: confirmedAt(computer, report.appliedDigest, now),
    failure: report.failure,
    lastCheckInAt: now,
    ...repair(computer, report.restoredAt, now),
  };
}

function confirmedAt(
  computer: Computer,
  appliedDigest: string | null,
  now: Date,
): Date | null {
  if (appliedDigest === null) return null;
  return appliedDigest === computer.appliedDigest ? computer.confirmedAt : now;
}

function repair(
  computer: Computer,
  reported: Date | null,
  now: Date,
): Pick<Computer, 'restoredAt' | 'reportedRestoredAt'> {
  if (
    !reported ||
    reported.getTime() === computer.reportedRestoredAt?.getTime()
  ) {
    const { restoredAt, reportedRestoredAt } = computer;
    return { restoredAt, reportedRestoredAt };
  }
  return {
    restoredAt: reported > now ? now : reported,
    reportedRestoredAt: reported,
  };
}
