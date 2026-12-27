# Spec: administrator sign-in (API)

The dashboard decides what every employee can connect to, so only administrators may use it. Version 1 of the code uses email and password. The production plan replaces this with the company login, so nothing outside the `auth` module may depend on passwords.

Follows `.claude/rules/auth.md`, `backend-architecture.md`, `api-contract.md`, and `tdd.md`. Module: `api/src/modules/auth`.

## Endpoints

| Request                                  | Success                             | Failure                                                 |
| ---------------------------------------- | ----------------------------------- | ------------------------------------------------------- |
| `POST /auth/login` `{ email, password }` | 200 `{ accessToken, refreshToken }` | 401, the same for an unknown email and a wrong password |
| `POST /auth/refresh` `{ refreshToken }`  | 200 `{ accessToken, refreshToken }` | 401                                                     |
| `POST /auth/logout` `{ refreshToken }`   | 204, also for an unknown token      |                                                         |
| `GET /auth/me`                           | 200 `{ email }`                     | 401                                                     |

- `login` allows 10 attempts a minute per client address and email together, on top of the general limit. The eleventh answers 429. One person guessing passwords in an office must not lock out the other administrators there.
- Emails are compared without regard to case or surrounding spaces.
- An unknown email takes as long to refuse as a wrong password, so the answer does not reveal which emails exist.

## Tokens and sessions

- The access token is a JWT signed with HS256 and `JWT_SECRET`, valid 15 minutes. It carries the administrator's id (`sub`), the session's id (`sid`) and nothing personal. Every request checks that the session is still active, so signing out and replacing a password take effect at once. The API refuses to start when `JWT_SECRET` is missing or shorter than 32 characters.
- The refresh token is `<session id>.<HMAC>`: an HMAC of the session id and its rotation number, keyed from `JWT_SECRET`, base64url. Only its SHA-256 hash is stored.
- A session lasts 30 days from sign-in, refreshed or not.
- Refresh moves the session to its next rotation and returns that token. For 30 seconds the previous token still works and returns the same current refresh token with a new access token, because parallel requests can arrive with it. The HMAC makes this possible without storing the token itself. Using it later, or using any older genuine token of the session, revokes the session.
- Two refreshes that arrive at the same moment both succeed and leave one valid session.

## Protecting the rest of the API

- A global guard requires an administrator's access token on every route. A route opts out with `@Public()`: `health`, `login`, `refresh`, and `logout`. Agent routes will use `@Public()` together with their own guard.
- `@CurrentAdministrator()` gives a controller `{ id }`, so other modules can record who made a change.
- Both decorators and the guard are the module's public interface, exported from `modules/auth/index.ts`.

## Creating an administrator

`pnpm admin:create <email>` reads the password from standard input without echoing it, and also accepts it piped in. It needs at least 12 characters. Running it for an existing email replaces the password and revokes that administrator's sessions, including one that is being opened with the old password at that moment. There is no sign-up page.

Passwords are hashed with Node's built-in `scrypt` and a random salt.

## Data

- `Administrator`: id (uuid), email (unique, lower case), password hash, created at
- `AdministratorSession`: id (uuid), administrator, token hash, previous token hash, rotation number, rotated at, expires at, revoked at
