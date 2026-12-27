import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import type { AuthenticatedComputer } from '../../../application/ports/computer-repository.js';
import { AuthenticateComputer } from '../../../application/use-cases/authenticate-computer.js';
import { UnknownCredentialError } from '../../../domain/computer-errors.js';
import { AgentRateLimits } from './agent-rate-limits.js';
import type { ComputerRequest } from './current-computer.decorator.js';

const BEARER_CREDENTIAL = /^Bearer ([\w-]{43})$/i;

@Injectable()
export class ComputerCredentialGuard implements CanActivate {
  constructor(
    private readonly authenticate: AuthenticateComputer,
    private readonly limits: AgentRateLimits,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<ComputerRequest>();
    request.computer = await this.identify(request);
    await this.limits.countCheckIn(request.computer.id);
    return true;
  }

  private async identify(
    request: ComputerRequest,
  ): Promise<AuthenticatedComputer> {
    const header = request.headers.authorization ?? '';
    const credential = BEARER_CREDENTIAL.exec(header)?.[1] ?? '';
    try {
      return await this.authenticate.execute(credential);
    } catch (error) {
      if (error instanceof UnknownCredentialError) {
        await this.limits.countUnknownCredential(request.ip ?? '');
      }
      throw error;
    }
  }
}
