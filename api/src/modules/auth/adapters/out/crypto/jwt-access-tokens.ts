import { JwtService } from '@nestjs/jwt';
import {
  AccessTokens,
  type AccessTokenSubject,
} from '../../../application/ports/access-tokens.js';

export class JwtAccessTokens extends AccessTokens {
  private readonly jwt: JwtService;

  constructor(secret: string) {
    super();
    this.jwt = new JwtService({
      secret,
      signOptions: { algorithm: 'HS256', expiresIn: '15m' },
      verifyOptions: { algorithms: ['HS256'] },
    });
  }

  issue({ administratorId, sessionId }: AccessTokenSubject): Promise<string> {
    return this.jwt.signAsync({ sub: administratorId, sid: sessionId });
  }

  async verify(token: string): Promise<AccessTokenSubject | null> {
    try {
      const { sub, sid } = await this.jwt.verifyAsync<{
        sub?: string;
        sid?: string;
      }>(token);
      return sub && sid ? { administratorId: sub, sessionId: sid } : null;
    } catch {
      return null;
    }
  }
}
