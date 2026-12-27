import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { trustProxies } from './trusted-proxies.js';

export function configureApp(app: NestExpressApplication): void {
  const config = app.get(ConfigService);
  const origins = config.get<string>('CORS_ORIGINS') ?? '';

  trustProxies(app, config.get<string>('TRUSTED_PROXIES') ?? '');
  app.use(helmet());
  app.enableCors({
    origin: origins
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
