export interface AccessTokenSubject {
  administratorId: string;
  sessionId: string;
}

export abstract class AccessTokens {
  abstract issue(subject: AccessTokenSubject): Promise<string>;

  /** Null when the token is not valid. Does not check the session. */
  abstract verify(token: string): Promise<AccessTokenSubject | null>;
}
