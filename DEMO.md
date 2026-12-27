# Demo sign-in

For trying the dashboard on your own computer. Never use this account or password in a real deployment.

| Field    | Value                   |
| -------- | ----------------------- |
| Page     | http://localhost:3001   |
| Email    | `admin@trinity.example` |
| Password | `9f7Q5R0AlO1aGkO+h52K`  |

The account does not exist until you create it. Do steps 1 to 3 of "Run it on your computer" in the [README](README.md), and in place of its `pnpm admin:create` command run this one in `api`:

```bash
printf '%s\n' '9f7Q5R0AlO1aGkO+h52K' | pnpm admin:create admin@trinity.example
```

`JWT_SECRET` and `ENROLLMENT_KEY` are not here on purpose: everyone creates their own in `api/.env`.
