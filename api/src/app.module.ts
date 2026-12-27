import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { minutes, ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './modules/auth/auth.module.js';
import { AdministratorGuard } from './modules/auth/index.js';
import { ComputersModule } from './modules/computers/computers.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { PolicyModule } from './modules/policy/policy.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

const DEFAULT_RATE_LIMIT = 300;

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          ttl: minutes(1),
          limit: Number(config.get('RATE_LIMIT')) || DEFAULT_RATE_LIMIT,
        },
      ],
    }),
    PrismaModule,
    AuthModule,
    HealthModule,
    PolicyModule,
    ComputersModule,
  ],
  // Guards run in this order, so requests without a token are rate limited too.
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useExisting: AdministratorGuard },
  ],
})
export class AppModule {}
