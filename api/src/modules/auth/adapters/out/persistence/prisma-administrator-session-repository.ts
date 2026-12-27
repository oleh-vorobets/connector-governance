import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../../prisma/prisma.service.js';
import { AdministratorSessionRepository } from '../../../application/ports/administrator-session-repository.js';
import type { AdministratorSession } from '../../../domain/administrator-session.js';

@Injectable()
export class PrismaAdministratorSessionRepository extends AdministratorSessionRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  findById(id: string): Promise<AdministratorSession | null> {
    return this.prisma.administratorSession.findUnique({ where: { id } });
  }

  add(
    session: AdministratorSession,
    verifiedPasswordHash: string,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      // The lock makes a password replacement wait, so it also revokes this
      // session, or makes this wait and see the new hash.
      const [administrator] = await tx.$queryRaw<{ passwordHash: string }[]>`
        SELECT password_hash AS "passwordHash" FROM administrators
        WHERE id = ${session.administratorId}::uuid FOR UPDATE`;
      if (administrator?.passwordHash !== verifiedPasswordHash) return false;

      await tx.administratorSession.create({ data: session });
      return true;
    });
  }

  async saveRotation(session: AdministratorSession): Promise<boolean> {
    const { id, tokenHash, previousTokenHash, rotation, rotatedAt } = session;
    // One conditional UPDATE, so only one of several parallel requests wins.
    const { count } = await this.prisma.administratorSession.updateMany({
      where: { id, rotation: rotation - 1, revokedAt: null },
      data: { tokenHash, previousTokenHash, rotation, rotatedAt },
    });
    return count === 1;
  }

  async revoke(id: string, now: Date): Promise<void> {
    await this.prisma.administratorSession.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: now },
    });
  }
}
