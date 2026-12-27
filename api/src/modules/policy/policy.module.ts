import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PolicyController } from './adapters/in/http/policy.controller.js';
import { AuthPublisherDirectory } from './adapters/out/auth/auth-publisher-directory.js';
import { loadConnectorPackages } from './adapters/out/openai/connector-packages.js';
import { OpenAiConnectorCatalog } from './adapters/out/openai/openai-connector-catalog.js';
import { OpenAiPolicyFiles } from './adapters/out/openai/openai-policy-files.js';
import { PrismaPolicyRepository } from './adapters/out/persistence/prisma-policy-repository.js';
import { Clock } from './application/ports/clock.js';
import { ConnectorCatalog } from './application/ports/connector-catalog.js';
import { PolicyFiles } from './application/ports/policy-files.js';
import { PolicyRepository } from './application/ports/policy-repository.js';
import { PublisherDirectory } from './application/ports/publisher-directory.js';
import { GetHistory } from './application/use-cases/get-history.js';
import { GetPolicyFiles } from './application/use-cases/get-policy-files.js';
import { GetPolicy } from './application/use-cases/get-policy.js';
import { ListConnectors } from './application/use-cases/list-connectors.js';
import { PublishPolicy } from './application/use-cases/publish-policy.js';

@Module({
  imports: [AuthModule],
  controllers: [PolicyController],
  providers: [
    { provide: PolicyRepository, useClass: PrismaPolicyRepository },
    { provide: PublisherDirectory, useClass: AuthPublisherDirectory },
    { provide: Clock, useValue: { now: () => new Date() } satisfies Clock },
    {
      provide: ConnectorCatalog,
      useFactory: () => new OpenAiConnectorCatalog(loadConnectorPackages()),
    },
    {
      provide: PolicyFiles,
      useFactory: () => new OpenAiPolicyFiles(loadConnectorPackages()),
    },
    {
      provide: ListConnectors,
      inject: [ConnectorCatalog, PolicyRepository],
      useFactory: (...ports: ConstructorParameters<typeof ListConnectors>) =>
        new ListConnectors(...ports),
    },
    {
      provide: GetPolicy,
      inject: [PolicyRepository, ConnectorCatalog],
      useFactory: (...ports: ConstructorParameters<typeof GetPolicy>) =>
        new GetPolicy(...ports),
    },
    {
      provide: PublishPolicy,
      inject: [PolicyRepository, ConnectorCatalog, PublisherDirectory, Clock],
      useFactory: (...ports: ConstructorParameters<typeof PublishPolicy>) =>
        new PublishPolicy(...ports),
    },
    {
      provide: GetHistory,
      inject: [PolicyRepository],
      useFactory: (policies: PolicyRepository) => new GetHistory(policies),
    },
    {
      provide: GetPolicyFiles,
      inject: [PolicyRepository, ConnectorCatalog, PolicyFiles],
      useFactory: (...ports: ConstructorParameters<typeof GetPolicyFiles>) =>
        new GetPolicyFiles(...ports),
    },
  ],
  exports: [GetPolicyFiles],
})
export class PolicyModule {}
