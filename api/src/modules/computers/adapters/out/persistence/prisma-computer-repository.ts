import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../../prisma/prisma.service.js';
import {
  type AuthenticatedComputer,
  ComputerRepository,
  type Enrollment,
} from '../../../application/ports/computer-repository.js';
import type { Computer } from '../../../domain/computer.js';

const withoutCredential = { credentialHash: true } as const;

@Injectable()
export class PrismaComputerRepository extends ComputerRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async enroll(enrollment: Enrollment): Promise<string> {
    const { machineId, name, platform, agentVersion, credentialHash } =
      enrollment;
    const { id } = await this.prisma.computer.upsert({
      where: { machineId },
      create: enrollment,
      update: {
        name,
        platform,
        agentVersion,
        credentialHash,
        appliedVersion: null,
        appliedDigest: null,
        confirmedAt: null,
        failure: null,
      },
      select: { id: true },
    });
    return id;
  }

  async findIdByCredentialHash(credentialHash: string): Promise<string | null> {
    const found = await this.prisma.computer.findUnique({
      where: { credentialHash },
      select: { id: true },
    });
    return found?.id ?? null;
  }

  update(
    { id, credentialHash }: AuthenticatedComputer,
    change: (computer: Computer) => Computer,
  ): Promise<Computer | null> {
    return this.prisma.$transaction(async (transaction) => {
      // Prisma has no row locks of its own, and simultaneous check-ins and enrollments must wait for each other.
      await transaction.$queryRaw`SELECT 1 FROM computers WHERE id = ${id}::uuid FOR UPDATE`;
      const stored = await transaction.computer.findUnique({
        where: { id, credentialHash },
        omit: withoutCredential,
      });
      if (!stored) return null;

      return transaction.computer.update({
        where: { id },
        data: change(stored),
        omit: withoutCredential,
      });
    });
  }

  findAll(): Promise<Computer[]> {
    return this.prisma.computer.findMany({ omit: withoutCredential });
  }

  async remove(id: string): Promise<boolean> {
    const { count } = await this.prisma.computer.deleteMany({ where: { id } });
    return count === 1;
  }
}
