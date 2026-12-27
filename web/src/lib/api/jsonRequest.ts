import 'server-only';

interface IJsonRequest {
  method: string;
  body?: unknown;
  /** The visitor's X-Forwarded-For. Without it, everyone shares one rate limit. */
  visitor: string | null;
  accessToken?: string;
}

/** An uncached request made on behalf of one visitor. */
export function jsonRequest(options: IJsonRequest): RequestInit {
  const { method, body, visitor, accessToken } = options;
  return {
    method,
    cache: 'no-store',
    headers: {
      'content-type': 'application/json',
      ...(visitor && { 'x-forwarded-for': visitor }),
      ...(accessToken && { authorization: `Bearer ${accessToken}` }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  };
}
