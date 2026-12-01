# JudoBit API

The backend for **JudoBit**, a management app for a multi-location judo club.
It handles members and their families, training attendance with QR check-in,
belt promotions, competitions with a season leaderboard, and membership
payments flowing into a cash register for each location.

Built with **NestJS 11**, **Prisma 7** and **PostgreSQL**, in TypeScript.

## Features

**Roles.** Every route is checked against five roles:

| Role | Can do |
|---|---|
| `ADMIN` | Everything, across all locations; manages user accounts |
| `HEAD_TRAINER` | Trainer rights plus the cash register for their own location |
| `TRAINER` | Members, trainings, promotions and competitions; payments for their own location |
| `PARENT` | Their children's profiles and stats, the leaderboard; checks children in to training |
| `MEMBER` | Their own profile and stats, the leaderboard; checks in to training |

**Members and families.** Member profiles with belt, group, medical-check and
registration dates. Parent accounts link to their children, and member
accounts link to their own profile.

**Trainings and QR check-in.** Trainers record attendance. Members and
parents can also check in themselves within a 45-minute window after a
training is created. Each attendance earns a season point.

**Belt promotions.** A promotion starts as a draft list of candidates and is
applied in one step, which updates every candidate's belt together. The apply
step is atomic, so a double click can't apply it twice. Deleting an applied
promotion restores everyone's previous belt.

**Competitions and leaderboard.** Participation and match wins add season
points. Editing or deleting a competition reverses the points it awarded. The
leaderboard ranks members per season.

**Payments and cash registers.** Each location has a register whose balance
changes with payments, expenses and other revenue. Payments mark members as
paid. Every money record stores who created it. A deleted payment is kept and
hidden, recording who deleted it, and members' payment dates are restored.

**Accounts by invitation.** When an admin creates an account, the API
returns a one-time invite token, valid for 7 days, for the frontend to turn
into a link. The new user sets their own password through it.

## Security

The API was audited and hardened. The main measures:

- **Authentication:** short-lived JWT access tokens (15 min) with rotating
  refresh tokens (7 days). Refresh tokens and invite tokens are stored only
  as SHA-256 hashes. Passwords use **argon2**.
- **Revocation:** a per-user `tokenVersion` revokes every session on logout
  or password change.
- **Authorization:** global guards deny by default. Routes declare their
  roles, and location-scoped data (payments, cash registers) is filtered by
  the caller's location.
- **Input handling:** all input goes through DTOs with `class-validator` and
  a whitelisting `ValidationPipe`. Services build database writes from named
  fields only, never by spreading request bodies, which prevents mass
  assignment and Prisma nested-write abuse.
- **Abuse protection:** rate limits on auth routes, per account and per IP,
  against brute force and password spraying. Failed logins take the same
  time whether or not the account exists, and give the same message.
- **Privacy:** the leaderboard, which members and parents can see, returns
  ranking fields only, not contact or health data.
- **Errors and headers:** `helmet` security headers. Known Prisma errors
  become 404 or 409 responses with generic messages, not 500s that leak
  table names.
- **Audit trail:** who recorded or deleted each payment, and who recorded each
  expense and revenue.

## Tech stack

| | |
|---|---|
| Framework | NestJS 11 (Express) |
| Database | PostgreSQL, Prisma 7 ORM with the `pg` driver adapter, 30+ migrations |
| Auth | Passport JWT, argon2, `@nestjs/throttler` |
| Validation | class-validator and class-transformer |
| Language | TypeScript (ES modules) |

The API has 46 routes across 9 controllers, over 13 data models.

## Project structure

```
src/
  auth/            login, refresh, invites, profile; JWT strategy, guards, rate limiting
  user/            account management (admin)
  member/          member profiles, leaderboard, stats
  training/        trainings, attendance, QR check-in
  promotions/      belt promotions (draft → apply)
  competition/     competitions, matches, season points
  payment/         membership payments
  cash-register/   balances, expenses, revenue per location
  points/          shared season-points logic
  prisma-exception.filter.ts   maps Prisma errors to HTTP responses
prisma/
  schema.prisma    data model
  migrations/      migration history
  seed.ts          creates the cash registers and the first admin account
```

## Running locally

Requirements: Node.js 22 and PostgreSQL.

```bash
npm install
```

Create a `.env` file in the project root:

```env
DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/judobit
JWT_SECRET=<long random string>
JWT_REFRESH_SECRET=<a different long random string>
# optional
PORT=4000
TRUST_PROXY=1   # only when running behind a reverse proxy
```

Apply the migrations and generate the Prisma client:

```bash
npx prisma migrate deploy
npx prisma generate
```

Create a cash register for each location and the first admin account:

```bash
npm run seed -- --email admin@example.com --first-name Ana --last-name Admin --location <LOCATION>
```

The script asks for the password twice, with hidden input and at least 8
characters, and stores an argon2 hash. `--location` must be one of the
`Location` values in `prisma/schema.prisma`; the script lists them if the
value is wrong. The script only creates an admin while none exists. After
that, the admin creates further accounts through the invite flow. Where
there's no terminal to type into, set `SEED_ADMIN_PASSWORD` instead.

Payments, expenses and revenues need the location's cash register. Run
`npm run seed` without flags to create only the missing registers, for a
database that already has an admin or after adding a `Location` value.
Existing registers and their balances are left as they are.

Start the API:

```bash
npm run start:dev
```

The API listens on `http://localhost:4000`. Log in with `POST /auth/login`.

Production build:

```bash
npm run build
npm run start:prod
```

On a fresh production database, run `npx prisma migrate deploy`, then the
seed command once from the server's shell.
