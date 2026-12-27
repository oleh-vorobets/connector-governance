import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AdministratorGuard } from './adapters/in/http/administrator.guard.js';
import { AuthController } from './adapters/in/http/auth.controller.js';
import { HmacRefreshTokens } from './adapters/out/crypto/hmac-refresh-tokens.js';
import { JwtAccessTokens } from './adapters/out/crypto/jwt-access-tokens.js';
import { ScryptPasswordHasher } from './adapters/out/crypto/scrypt-password-hasher.js';
import { PrismaAdministratorRepository } from './adapters/out/persistence/prisma-administrator-repository.js';
import { PrismaAdministratorSessionRepository } from './adapters/out/persistence/prisma-administrator-session-repository.js';
import { AccessTokens } from './application/ports/access-tokens.js';
import { AdministratorRepository } from './application/ports/administrator-repository.js';
import { AdministratorSessionRepository } from './application/ports/administrator-session-repository.js';
import { PasswordHasher } from './application/ports/password-hasher.js';
import { RefreshTokens } from './application/ports/refresh-tokens.js';
import { AuthenticateAdministrator } from './application/use-cases/authenticate-administrator.js';
import { CreateAdministrator } from './application/use-cases/create-administrator.js';
import { GetAdministrator } from './application/use-cases/get-administrator.js';
import { RefreshSession } from './application/use-cases/refresh-session.js';
import { SignIn } from './application/use-cases/sign-in.js';
import { SignOut } from './application/use-cases/sign-out.js';

const MIN_SECRET_LENGTH = 32;

function readJwtSecret(config: ConfigService): string {
  const secret = config.get<string>('JWT_SECRET') ?? '';
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET must be set to at least ${MIN_SECRET_LENGTH} characters`,
    );
  }
  return secret;
}

@Module({
  controllers: [AuthController],
  providers: [
    AdministratorGuard,
    {
      provide: AdministratorRepository,
      useClass: PrismaAdministratorRepository,
    },
    {
      provide: AdministratorSessionRepository,
      useClass: PrismaAdministratorSessionRepository,
    },
    { provide: PasswordHasher, useClass: ScryptPasswordHasher },
    {
      provide: AccessTokens,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new JwtAccessTokens(readJwtSecret(config)),
    },
    {
      provide: RefreshTokens,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new HmacRefreshTokens(readJwtSecret(config)),
    },
    {
      provide: SignIn,
      inject: [
        AdministratorRepository,
        AdministratorSessionRepository,
        PasswordHasher,
        AccessTokens,
        RefreshTokens,
      ],
      useFactory: (...ports: ConstructorParameters<typeof SignIn>) =>
        new SignIn(...ports),
    },
    {
      provide: RefreshSession,
      inject: [AdministratorSessionRepository, AccessTokens, RefreshTokens],
      useFactory: (...ports: ConstructorParameters<typeof RefreshSession>) =>
        new RefreshSession(...ports),
    },
    {
      provide: SignOut,
      inject: [AdministratorSessionRepository, RefreshTokens],
      useFactory: (...ports: ConstructorParameters<typeof SignOut>) =>
        new SignOut(...ports),
    },
    {
      provide: AuthenticateAdministrator,
      inject: [AccessTokens, AdministratorSessionRepository],
      useFactory: (
        ...ports: ConstructorParameters<typeof AuthenticateAdministrator>
      ) => new AuthenticateAdministrator(...ports),
    },
    {
      provide: GetAdministrator,
      inject: [AdministratorRepository],
      useFactory: (administrators: AdministratorRepository) =>
        new GetAdministrator(administrators),
    },
    {
      provide: CreateAdministrator,
      inject: [AdministratorRepository, PasswordHasher],
      useFactory: (
        ...ports: ConstructorParameters<typeof CreateAdministrator>
      ) => new CreateAdministrator(...ports),
    },
  ],
  exports: [AdministratorGuard, GetAdministrator],
})
export class AuthModule {}
