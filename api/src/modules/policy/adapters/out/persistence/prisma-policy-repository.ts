import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../../../generated/prisma/client.js';
import { PrismaService } from '../../../../../prisma/prisma.service.js';
import {
  type LastChange,
  PolicyRepository,
} from '../../../application/ports/policy-repository.js';
import { PolicyVersionConflictError } from '../../../domain/policy-errors.js';
import type { Policy } from '../../../domain/policy.js';
import type { Publication } from '../../../domain/publication.js';

const UNIQUE_CONSTRAINT_FAILED = 'P2002';

@Injectable()
export class PrismaPolicyRepository extends PolicyRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  findCurrent(): Promise<Policy | null> {
    return this.prisma.policyVersion.findFirst({
      orderBy: { version: 'desc' },
    });
  }

  async add({ changes, ...policy }: Publication): Promise<void> {
    try {
      // The version is the primary key, so only one of several simultaneous publications fits.
      await this.prisma.policyVersion.create({
        data: {
          ...policy,
          changes: {
            create: changes.map(({ id, name, approved }) => ({
              connectorId: id,
              connectorName: name,
              approved,
            })),
          },
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === UNIQUE_CONSTRAINT_FAILED
      ) {
        throw new PolicyVersionConflictError();
      }
      throw error;
    }
  }

  async findLatest(limit: number): Promise<Publication[]> {
    const versions = await this.prisma.policyVersion.findMany({
      orderBy: { version: 'desc' },
      take: limit,
      include: { changes: true },
    });
    return versions.map(({ changes, ...policy }) => ({
      ...policy,
      changes: changes.map(({ connectorId, connectorName, approved }) => ({
        id: connectorId,
        name: connectorName,
        approved,
      })),
    }));
  }

  async findLastChanges(): Promise<LastChange[]> {
    const changes = await this.prisma.policyChange.findMany({
      distinct: ['connectorId'],
      orderBy: [{ connectorId: 'asc' }, { version: 'desc' }],
      select: {
        connectorId: true,
        policy: { select: { publishedAt: true } },
      },
    });
    return changes.map(({ connectorId, policy }) => ({
      connectorId,
      changedAt: policy.publishedAt,
    }));
  }
}
