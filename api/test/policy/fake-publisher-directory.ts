import { PublisherDirectory } from '../../src/modules/policy/application/ports/publisher-directory.js';

const emails = new Map([
  ['administrator-1', 'admin@example.test'],
  ['administrator-2', 'second@example.test'],
]);

export class FakePublisherDirectory extends PublisherDirectory {
  emailOf(administratorId: string): Promise<string> {
    const email = emails.get(administratorId);
    return email
      ? Promise.resolve(email)
      : Promise.reject(new Error(`No administrator ${administratorId}`));
  }
}
