# Spec: dashboard API

What the dashboard reads and changes. Every route needs a signed-in administrator (`administrator-sign-in.md`). Terms: `GLOSSARY.md`. Times are ISO 8601 in UTC.

## Connectors and policy

`GET /connectors` → `[{ id, name, publisher, category, summary, address, approved, changedAt }]`, by name

- `id` is OpenAI's own identifier, such as `slack`. `address` is the service it talks to.
- `approved` follows the current policy. `changedAt` is when it last changed, or `null`.

`GET /policy` → `{ version, publishedAt, publishedBy, approvedConnectorIds }`

- `approvedConnectorIds` leaves out a connector that is no longer in the catalog, because computers no longer get it.
- Before the first publication: version 0, nothing approved, `publishedAt` and `publishedBy` are `null`.

`POST /policy` `{ basedOnVersion, approvedConnectorIds }` → 201, the new policy

- Replaces the whole set and increases the version by one.
- 409 when `basedOnVersion` is no longer current, so two administrators cannot overwrite each other unseen.
- 422 for an unknown connector, or when nothing would change.
- Unpublished choices live only in the dashboard. The API knows published policies only.

## Computers

`GET /computers?status=&search=` → `{ policyVersion, counts, items }`

- `counts`: `{ confirmed, outstanding, failed, silent }` over all computers, whatever the filter.
- Item: `{ id, name, platform, agentVersion, status, appliedVersion, confirmedAt, lastCheckInAt, enrolledAt, restoredAt }`, at most 200, those needing attention first, then by name.
- `confirmedAt` is when the computer first reported the files it applies now.
- `search` matches part of the name, without regard to case.

Status, first match wins:

1. `silent`: no check-in for 24 hours
2. `failed`: the last check-in reported a failure
3. `confirmed`: the applied digest is that of the current files for its platform
4. `outstanding`: anything else

`DELETE /computers/:id` → 204, or 404. For a retired computer. Its credential stops working; an agent that is still running enrolls again and reappears.

## History

`GET /history` → `[{ version, publishedAt, publishedBy, approved, blocked }]`, newest first, at most 100

- `approved` and `blocked` list the connectors, as `{ id, name }`, that this version changed.
- Entries are never edited or deleted.
