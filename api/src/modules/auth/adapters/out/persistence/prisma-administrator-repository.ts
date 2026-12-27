import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../../prisma/prisma.service.js';
import { AdministratorRepository } from '../../../application/ports/administrator-repository.js';
import type { Administrator } from '../../../domain/administrator.js';

@Injectable()
export class PrismaAdministratorRepository extends AdministratorRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  findByEmail(email: string): Promise<Administrator | null> {
    return this.prisma.administrator.findUnique({ where: { email } });
  }

  findById(id: string): Promise<Administrator | null> {
    return this.prisma.administrator.findUnique({ where: { id } });
  }

  async save(administrator: Administrator): Promise<void> {
    const { id, email, passwordHash, createdAt } = administrator;
    await this.prisma.$transaction(async (tx) => {
      const saved = await tx.administrator.upsert({
        where: { email },
        create: { id, email, passwordHash, createdAt },
        update: { passwordHash },
      });
      await tx.administratorSession.updateMany({
        where: { administratorId: saved.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
  }
}
