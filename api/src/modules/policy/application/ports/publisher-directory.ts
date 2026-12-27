export abstract class PublisherDirectory {
  abstract emailOf(administratorId: string): Promise<string>;
}
