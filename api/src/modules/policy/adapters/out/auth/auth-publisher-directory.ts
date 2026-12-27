import { Injectable } from '@nestjs/common';
import { GetAdministrator } from '../../../../auth/index.js';
import { PublisherDirectory } from '../../../application/ports/publisher-directory.js';

@Injectable()
export class AuthPublisherDirectory extends PublisherDirectory {
  constructor(private readonly getAdministrator: GetAdministrator) {
    super();
  }

  async emailOf(administratorId: string): Promise<string> {
    const { email } = await this.getAdministrator.execute(administratorId);
    return email;
  }
}
