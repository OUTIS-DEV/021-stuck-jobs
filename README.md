# CompileFox — Jobs That Never Finish

Fernhill Prints sells photo prints online. Taking an order is instant: the website saves it and leaves the slow work to a background worker, which renders a print preview of each photo, emails the customer a confirmation and sends the order to the print lab. Since 09:40 on Saturday, no customer has received a confirmation and the lab has had no orders. Nothing has crashed. Find out why, and fix it.

This project is intentionally broken. Everything you need is on your machine: no database, no external services.

## Requirements

- Node.js 20+ (22 recommended)
- npm

## Start locally

```bash
npm ci
cp .env.example .env
npm run api        # orders API and worker on http://127.0.0.1:3021
```

Three of this morning's orders are queued when it starts. The first customer uploaded a photo from their phone. Watch the log.

## Incident

Message from the customer service team:

> Since this morning nobody has had an order confirmation, and the lab says they have received nothing. Customers are emailing to ask if their order went through. The website takes orders fine.

The worker log from that morning:

```text
09:40:12.204 [worker] job_0001 render-preview failed (attempt 1): Unsupported image: HEIC header truncated (IMG_4471.HEIC)
09:40:12.224 [worker] job_0001 render-preview failed (attempt 2): Unsupported image: HEIC header truncated (IMG_4471.HEIC)
09:40:12.244 [worker] job_0001 render-preview failed (attempt 3): Unsupported image: HEIC header truncated (IMG_4471.HEIC)
… 4 hours later …
13:41:07.916 [worker] job_0001 render-preview failed (attempt 722914): Unsupported image: HEIC header truncated (IMG_4471.HEIC)
```

The photo was cut off during upload: no code can render it, and support will ask the customer to upload it again. Everything else must keep working in the meantime.

## What "fixed" means

- A job that fails is tried again later, waiting longer before each attempt: 2 seconds, then 4, 8 and 16.
- After 5 failed attempts, the job is given up and kept as a dead letter with its last error. It is never run again.
- A job that can never succeed never holds up the jobs behind it.
- A job that fails only once (the print lab sometimes answers 503) still succeeds on a later attempt.

## API

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/api/orders` | `{ "email", "photoIds": ["ph_2091", …] }` → the order and its queued jobs |
| GET | `/api/orders/:id` | the order and the status of each of its jobs |
| GET | `/api/queue` | counts per status and the oldest queued job (its age and attempts) |
| GET | `/api/queue/jobs?status=queued` | jobs, filtered by `queued`, `running`, `done` or `dead` |
| GET | `/api/queue/dead` | dead letters: jobs that will not be run again |
| POST | `/api/queue/jobs/:id/bury` | lets the on-call engineer give up on a queued job by hand |

Photos you can order: `ph_2091` to `ph_2095`. `ph_2093` is the cut-off phone photo. Keep the API as it is.

## Tests

```bash
npm test
```

The API tests and the normal-order tests pass on the starter. Three queue tests are expected to fail until the bug is fixed. The tests use a fake clock, so minutes of retries run in a fraction of a second.

`npm run typecheck` checks the TypeScript.

## Project map

- `src/queue/worker.ts` — takes the next ready job, runs it, and decides what happens when it fails
- `src/queue/jobStore.ts` — the jobs table (in memory here; Postgres in production)
- `src/jobs/handlers.ts` — what each job type does
- `src/services/` — the image service, the mail provider and the print lab
- `src/orders.ts` — taking an order queues its jobs
- `src/app.ts` — the HTTP API
- `src/config.ts` — settings from `.env`
