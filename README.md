# Host24-7

**A lightweight, self-hosted uptime monitoring platform built with Node.js.**

Host24-7 checks websites and HTTP services on a schedule, records response times and availability, and provides a dashboard plus a small REST API.

> Host24-7 is an independent open-source project. It is not affiliated with any commercial hosting provider.

## Features

- Scheduled HTTP/HTTPS checks.
- Response-time measurement and status-code tracking.
- Dashboard for adding, viewing and removing monitors.
- Availability history for each monitor.
- JSON-file persistence (no database required).
- REST API for integrations.
- Optional API-key protection for write operations.
- Automated tests using Node's built-in test runner.
- No runtime dependencies.

## Requirements

- Node.js 20 or newer.
- npm (included with Node.js).

## Quick start

```bash
git clone https://github.com/YOUR_USERNAME/host24-7.git
cd host24-7
npm start
```

Open [http://localhost:3000](http://localhost:3000).

The first run creates `data/monitors.json` automatically.

## Configuration

Copy `.env.example` to `.env` and set the values you need. Host24-7 intentionally has no external dependency for environment loading, so export variables in your shell or use your hosting provider's environment settings.

| Variable | Default | Description |
|---|---:|---|
| `PORT` | `3000` | HTTP server port |
| `CHECK_INTERVAL_MS` | `60000` | Time between checks |
| `REQUEST_TIMEOUT_MS` | `10000` | Maximum duration of a check |
| `API_KEY` | empty | Optional key for write operations |
| `DATA_DIR` | `./data` | Directory used for persistent JSON data |

Example (PowerShell):

```powershell
$env:PORT="3000"
$env:CHECK_INTERVAL_MS="60000"
$env:API_KEY="replace-this-with-a-long-random-secret"
npm start
```

If `API_KEY` is configured, send it in the `x-api-key` header when creating or deleting monitors. The dashboard includes an API-key field for this purpose. Read-only endpoints remain public.

## API

### `GET /api/health`

Returns application health.

### `GET /api/monitors`

Returns all monitors and their latest check information.

### `POST /api/monitors`

Creates a monitor.

Request:

```json
{
  "name": "Example website",
  "url": "https://example.com"
}
```

### `DELETE /api/monitors/:id`

Deletes a monitor and its stored history.

### `GET /api/monitors/:id/history`

Returns the most recent check records for a monitor.

### Example with curl

```bash
curl http://localhost:3000/api/monitors

curl -X POST http://localhost:3000/api/monitors \
  -H "Content-Type: application/json" \
  -H "x-api-key: YOUR_API_KEY" \
  -d '{"name":"Example","url":"https://example.com"}'
```

When `API_KEY` is empty, write operations are open. Set a strong key before making the service accessible to other people or the public internet.

## Tests

Run:

```bash
npm test
npm run check
```

Tests use `node:test` and do not require a third-party test framework.

## Deployment

Host24-7 can run on any service that supports Node.js 20+ and a persistent writable disk.

1. Push this repository to GitHub.
2. Create a Node.js service with the start command `npm start`.
3. Set `PORT` if required by the platform.
4. Set a strong `API_KEY`.
5. Mount persistent storage and point `DATA_DIR` to it.
6. Keep the process running so scheduled checks continue.

**Important:** ephemeral hosting filesystems may erase monitor data after redeployments. Use persistent storage for production.

## Security and operational notes

- Only monitor systems you own or are authorized to test.
- Do not expose the service publicly without setting `API_KEY`.
- Use HTTPS at your reverse proxy or hosting platform.
- The application validates monitor URLs and only accepts HTTP/HTTPS.
- This is a lightweight monitoring tool, not a high-availability distributed monitoring system.
- Checks originate from the machine running Host24-7. Ensure outbound network access is allowed.

## Contributing

Issues and pull requests are welcome. Please include reproduction steps for bugs and tests for new behavior where practical.

## License

MIT. See [LICENSE](LICENSE).
