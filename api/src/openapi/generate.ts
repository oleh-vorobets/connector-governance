import { writeFile } from 'node:fs/promises';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { createOpenApiDocument } from './create-openapi-document.js';

// Preview mode reads the routes without creating providers, so no database
// or configuration is needed.
const app = await NestFactory.create(AppModule, {
  preview: true,
  logger: ['error'],
});
const document = createOpenApiDocument(app);
await writeFile('openapi.json', `${JSON.stringify(document, null, 2)}\n`);
await app.close();
