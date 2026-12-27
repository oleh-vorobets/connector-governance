import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { createAdministratorCommand } from '../modules/auth/adapters/in/cli/create-administrator.command.js';
import { CreateAdministrator } from '../modules/auth/application/use-cases/create-administrator.js';

const app = await NestFactory.createApplicationContext(AppModule, {
  logger: ['error'],
});
try {
  process.exitCode = await createAdministratorCommand(
    app.get(CreateAdministrator, { strict: false }),
    {
      args: process.argv.slice(2),
      input: process.stdin,
      output: process.stdout,
    },
  );
} finally {
  await app.close();
}
