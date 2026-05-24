# Prowider Mini Lead Distribution System

This project implements the full stack internship assignment from `Full Stack Internship Evaluation Assignment.pdf`.

## Stack

- Next.js App Router
- PostgreSQL
- Prisma ORM
- Polling for realtime dashboard updates

## Assignment Coverage

- `/request-service`: public customer form with name, phone number, city, service type, and description.
- `/dashboard`: provider dashboard showing remaining quota, lead count, and assigned leads from the database.
- `/test-tools`: webhook and concurrency testing panel.
- Database persistence is mandatory: no in-memory, JSON file, or SQLite storage is used.

## Allocation Rules

Each lead is assigned to exactly 3 providers.

- Service 1 always tries Provider 1 first, then fills from Providers 2, 3, 4.
- Service 2 always tries Provider 5 first, then fills from Providers 6, 7, 8.
- Service 3 always tries Provider 1 and Provider 4 first, then fills from Providers 2, 3, 5, 6, 7, 8.

Mandatory providers are included when they still have quota. Remaining slots are filled using a persistent round-robin cursor stored in `ServiceAllocationState`, so allocation continues fairly after server restarts.

## Concurrency Handling

Lead creation and assignment run inside a PostgreSQL serializable transaction.

Inside the transaction:

- The lead is inserted.
- The service allocation row is locked with `FOR UPDATE`.
- Candidate provider rows are locked with `FOR UPDATE`.
- Provider quotas are decremented only after the final provider set is chosen.
- A DB unique constraint prevents duplicate leads for the same `phoneNumber + serviceId`.

If PostgreSQL reports a retryable transaction conflict or hosted-database connection pool timeout, the operation is retried with backoff. Transient hosted database connection failures are also retried for dashboard and seed-data reads.

## Webhook Idempotency

Quota reset is available only through `POST /api/webhook/quota-reset`.

The webhook requires an `eventId`. Each event is inserted into `WebhookEvent` with a unique primary key using `skipDuplicates`. If the same event is called again, the quota reset is skipped and the response reports `duplicate`.

## Local Setup

1. Install dependencies:

```bash
npm install
```

2. Create `.env` from `.env.example` and set `DATABASE_URL` to a PostgreSQL database.

3. Push the schema and seed the required services/providers:

```bash
npm run db:push
npm run db:seed
```

4. Start the app:

```bash
npm run dev
```

5. Open:

- `http://localhost:3000/request-service`
- `http://localhost:3000/dashboard`
- `http://localhost:3000/test-tools`

## Deployment Notes

Use a hosted PostgreSQL database such as Neon, Supabase, Railway, or Render PostgreSQL. Add `DATABASE_URL` in the hosting platform, run the Prisma setup commands during deployment, and submit the hosted app URL with this repository.
