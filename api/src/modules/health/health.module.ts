import { Module } from '@nestjs/common';
import { HealthController } from './adapters/in/http/health.controller.js';

@Module({
  controllers: [HealthController],
})
export class HealthModule {}
