export interface IssuedCredential {
  credential: string;
  hash: string;
}

export abstract class ComputerCredentials {
  abstract issue(): IssuedCredential;
  abstract hash(credential: string): string;
}
