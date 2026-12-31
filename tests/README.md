# Running Tests

| Tests   | Folder                   | Command             | Needs                          |
| ------- | ------------------------ | ------------------- | ------------------------------ |
| Offline | `tests/`, except `live/` | `npm test`          | Nothing. Also run on every PR. |
| Live    | [`tests/live/`](./live)  | `npm run test:live` | A real WhatsApp account        |

To run a single file, use `npm run test-single -- tests/util/util.js`.

## Adding tests

If the logic can be checked without WhatsApp, add an offline test. Any file outside `tests/live/` runs in CI, so it can't use a browser, an account or the internet.

Put a test in `tests/live/` only when it needs WhatsApp Web itself. CI doesn't run those tests, so say in your PR which ones you ran.

## Live tests

These tests require an authenticated WhatsApp Web session, as well as an additional phone that you can send messages to. They send real messages and create a group.

This can be configured using the following environment variables:

- `WWEBJS_TEST_CLIENT_ID`: `clientId` to use for local file based authentication (required for authenticated tests).
- `WWEBJS_TEST_REMOTE_ID`: A valid WhatsApp ID that you can send messages to, e.g. `123456789@c.us`. It should be different from the ID used by the provided session (required).

You can create a `.env` file in the root directory with these variables. See `.env.example` for a template.
