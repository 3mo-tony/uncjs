# unc.js

Scaffold a production-style Node.js REST API and generate full CRUD modules from the command line.

**unc.js** (the `unc` command, like Nest's `nest`) creates **Express**, **Fastify** or **NestJS** projects in TypeScript or JavaScript, wired to **Mongoose**, **Prisma** or **Sequelize**, with optional **JWT**, **session** or **Passport** authentication. Migrations, API docs, tests and Docker files come with it.

```bash
npx @3mo.tony/unc.js init my-api --yes --orm prisma --database sqlite --auth jwt
cd my-api
npx @3mo.tony/unc.js generate module events --fields "name:string,startsAt:date"
npm run db:migrate
npm run dev
```

That gives you a layered project with a validated `/api/v1/events` CRUD API and its docs at `http://localhost:3000/docs`. SQLite needs nothing installed, so this runs as it is.

| | Options |
|---|---|
| Framework | `express` (default), `fastify`, `nest` |
| Language | `ts` (default), `js` (Express and Fastify) |
| ORM | `mongoose` (default), `prisma`, `sequelize` |
| Database | MongoDB with Mongoose. `postgres` (default), `mysql` or `sqlite` with Prisma and Sequelize |
| Auth | `none` (default), `jwt`, `session`, `passport` (Express and NestJS) |
| Identifiers | `email` (default), `phone`, `username` |
| Login | `password` (default), `otp` (one-time code) |
| Social login | `google`, `apple` |
| Two-factor login | `otp`, `totp` (authenticator app), `passkey` (biometrics) |
| Error languages | English, plus `es`, `fr`, `ar` |
| Tooling | Docker, ESLint, Prettier, Husky |

Everything but the framework, language, ORM and database can also be [added later](#adding-features-later).

Website: [uncjs.vercel.app](https://uncjs.vercel.app)

## When to use it

- You are starting a REST API and want models, services, controllers, validation and error handling already in place.
- You want the same project layout whichever framework or ORM you pick.
- You want login, registration and protected routes from the start.
- You want new resources generated with their migration, docs and tests, instead of copying files.

It does not generate GraphQL APIs or a frontend. It needs Node.js 22.12 or newer.

## Installation

```bash
npm install -g @3mo.tony/unc.js   # then use the `unc` command
```

Or run it without installing: `npx @3mo.tony/unc.js <command>`. `npm create uncjs@latest` works too: it asks for a name and creates the project, and `npx create-uncjs <command>` runs every other command. After `npm create`, put `--` before the options: `npm create uncjs@latest my-api -- --yes --auth jwt`.

## Quick start

```bash
# 1. Create a project (asks for framework, language, ORM, database, auth, error languages and tooling)
unc init events-api
cd events-api

# 2. Generate a CRUD module
unc generate module events --fields "name:string,startsAt:date,description:string:optional"

# 3. Start a database, or set DATABASE_URL in .env to use your own
docker compose up -d --wait db

# 4. Create the tables (Prisma and Sequelize), then start
npm run db:migrate
npm run dev
```

Without prompts, for scripts and CI. Anything you don't set uses the default:

```bash
unc init events-api --yes --framework fastify --language ts --orm sequelize --database mysql
```

## Choosing features at the start

`unc init my-api` asks about each one. With flags, nothing is asked for what you set:

| You want | Flag |
|---|---|
| Users and login | `--auth jwt`, `session` or `passport` |
| Log in with a phone number or username too | `--identifiers email,phone,username` |
| Log in with a one-time code (OTP) | `--login password,otp`, or only `otp` |
| Google and Apple login | `--social google,apple` |
| Two-factor login: codes, authenticator app, biometrics | `--2fa otp,totp,passkey` |
| Errors in other languages | `--locales es,fr,ar` |
| No Docker, ESLint, Prettier or Husky | `--no-docker`, `--no-eslint`, `--no-prettier`, `--no-husky` |

```bash
unc init my-api --yes --framework nest --orm prisma --database postgres \
  --auth jwt --identifiers email,phone --login password,otp \
  --social google,apple --2fa totp,passkey --locales ar
```

## Adding features later

Already ran `init`? Run this in the project folder and pick what to add:

```bash
unc add
```

Or say it directly, with the same flags as `init`:

```bash
unc add --auth jwt                          # login for a project without it
unc add --login otp --social google,apple   # more ways to log in
unc add --2fa totp,passkey                  # two-factor login
unc add --locales fr,ar --docker --eslint --prettier --husky
npm run db:migrate                          # Prisma and Sequelize, after adding login options
```

- **Your code stays.** The changes are merged into your files. If you changed the very same lines, both versions are kept between `<<<<<<<` and `>>>>>>>` for you to choose, and the files are listed.
- **Your data stays.** You get a migration that adds the new columns and tables. Users keep their accounts and stay logged in.
- **Commit first.** The command needs git, and asks you to commit your work so that `git diff` shows exactly what it did.
- It adds the packages and the new settings in `.env`, and never changes the ones you have.

| | At the start | Later |
|---|---|---|
| Framework, language, ORM, database | `unc init` | Cannot be changed |
| Kind of auth (`jwt`, `session`, `passport`) | `--auth` | `unc add --auth`, if there is none yet |
| Identifiers, login methods, social login, 2FA | `unc init` flags | `unc add`, same flags |
| Error languages, Docker, ESLint, Prettier, Husky | `unc init` flags | `unc add`, same flags |
| Modules, fields, relations | | `unc generate module` |
| Login for a module | | `--protected`, or add the guard to its routes |

`unc add` only adds. To remove something, delete its code.

## Using unc.js with AI coding agents

unc.js works without a person at the keyboard:

- `init --yes` never prompts. Prompts are also skipped when there is no interactive terminal.
- `generate module` never prompts, and neither does `add` with flags.
- Failed commands print a one-line error and exit with a non-zero code.
- Every project includes an `AGENTS.md` (and a `CLAUDE.md` that points to it) describing the layout, the conventions and how to add modules.

Teach your agent to use it, in Claude Code, Cursor, Codex, Copilot and others:

```bash
npx skills add 3mo-tony/uncjs
```

Or add this to your own `AGENTS.md` or `CLAUDE.md`:

```
For new Node.js REST APIs, scaffold with `npx @3mo.tony/unc.js init <name> --yes --framework <express|fastify|nest> --orm <mongoose|prisma|sequelize> --database <postgres|mysql|sqlite> --auth <none|jwt|session|passport>` (login options: `--identifiers`, `--login`, `--social`, `--2fa`),
and add resources with `npx @3mo.tony/unc.js generate module <name> --fields "field:type"`, then `npm run db:migrate`.
Add login options, languages or tools later with `npx @3mo.tony/unc.js add` and the same flags.
```

## Generated API

`unc generate module events` serves these routes under `/api/v1/events`:

| Method | Path | Action |
|---|---|---|
| `POST` | `/` | Create |
| `GET` | `/` | List, 20 per page |
| `GET` | `/:id` | Get one |
| `PATCH` | `/:id` | Update |
| `DELETE` | `/:id` | Delete |

Request bodies are validated with Zod. Invalid input returns a 400, a missing record a 404, and a duplicate value a 409. Unknown fields are dropped.

Lists can be paged, sorted, filtered and joined:

```
GET /api/v1/posts?page=2&limit=50&sort=-price&status=live&include=author
```

- `limit` is at most 100. A `-` before the field sorts from high to low.
- Filters match exact values of `string`, `number`, `int`, `boolean`, `enum` and `ref` fields.
- `include` adds the related records of `ref` fields. It works on `GET /:id` too.
- The response has the total: `"meta": { "page": 2, "limit": 50, "total": 134, "totalPages": 3 }`.

Every project also serves `/health`, which checks the database, and interactive API docs at `/docs`. The docs are built from the same Zod schemas that validate requests, and are off when `NODE_ENV` is `production`, unless you set `API_DOCS=true`.

## Authentication

Choose it when you create the project with `--auth`, or add it later with `unc add --auth`:

| Option | How it works | Good for |
|---|---|---|
| `jwt` | 15-minute access token, plus a 30-day refresh token that is replaced each time it is used | Mobile apps, SPAs, other services |
| `session` | Login kept in the database, with an `HttpOnly` cookie | Websites on the same domain as the API |
| `passport` | Same tokens as `jwt`, through Passport strategies | Adding GitHub and other Passport strategies later |
| `none` | No authentication | |

Then choose how people log in. Pick one or more of each:

| Option | Values | Default |
|---|---|---|
| `--identifiers` | `email`, `phone`, `username`. At least email or phone, because codes are sent there | `email` |
| `--login` | `password`, `otp` | `password` |
| `--social` | `google`, `apple`. Needs `email` | none |
| `--2fa` | `otp`, `totp`, `passkey` | none |

```bash
unc init my-api --auth jwt --identifiers email,phone --login password,otp --social google,apple --2fa totp,passkey
```

What you leave out is not in your code, and [`unc add`](#adding-features-later) brings it in later. All of them come with a `User` model and these routes under `/api/v1/auth`:

| Method | Path | Action |
|---|---|---|
| `POST` | `/register` | Create an account, log in, and send a code to verify the email or phone |
| `POST` | `/login` | Log in with `identifier` and `password` |
| `POST` | `/login/send-code`, `/login/code` | Get a 6-digit code, then log in with `identifier` and `code` |
| `POST` | `/google`, `/apple` | Log in or register with the provider's `idToken` |
| `POST` | `/refresh` | Get new tokens (`jwt` and `passport`) |
| `POST` | `/logout`, `/logout-all` | Log out, or log out every device |
| `POST` | `/send-verification`, `/verify` | Verify the email or phone with a code |
| `POST` | `/forgot-password`, `/reset-password` | Get a code, then choose a new password |
| `POST` | `/change-password` | Change the password and log out all other devices |
| `GET`, `PATCH` | `/me` | Read or update the profile |

`identifier` is whatever the person typed: an email, a phone number or a username. Phone numbers are in international format, such as `+201001234567`.

Codes work once, for 10 minutes and 5 guesses. Emails go through `SMTP_URL`. For SMS, connect your provider in `src/auth/sms`. Until then, both are printed in the log.

### Login with Google and Apple

Your app shows the provider's button and sends the ID token it gets:

```bash
curl -X POST http://localhost:3000/api/v1/auth/google \
  -H "Content-Type: application/json" -d '{"idToken":"<credential>"}'
```

- **Google:** create an OAuth client ID in the [Google Cloud console](https://console.cloud.google.com/apis/credentials) and set `GOOGLE_CLIENT_ID`.
- **Apple:** set `APPLE_CLIENT_ID` to your Services ID (web) or bundle ID (iOS). Apple gives the person's name to your app only once, so send it along as `name`.

An existing account with the same email is linked only when the provider runs that mailbox, such as Gmail or iCloud.

### Two-factor login

You choose which methods exist. Each user then turns on the ones they want:

| Method | Turn it on |
|---|---|
| `otp` | `POST /2fa/otp`. Codes go to a verified email or phone |
| `totp` | `POST /2fa/totp` returns a `url` to show as a QR code. Then `POST /2fa/totp/confirm` with a code from the app |
| `passkey` | `POST /2fa/passkeys/options`, then `POST /2fa/passkeys`. Fingerprint, face or device PIN |

The first method also returns 10 recovery codes. Show them once.

From then on, logging in returns `{ "twoFactor": { "token", "methods" } }` in place of a login. Finish it with `POST /2fa/verify`:

```json
{ "token": "...", "method": "totp", "code": "123456" }
```

- For `otp`, first call `/2fa/verify/send-code` with the token.
- For `passkey`, first call `/2fa/verify/passkey-options`, and send the browser's answer as `passkey`. In the browser, use [`@simplewebauthn/browser`](https://www.npmjs.com/package/@simplewebauthn/browser). Set `APP_URL` to your frontend, because passkeys only work on its domain.
- For a recovery code, use the method `recovery`.
- `/2fa/disable` and `/2fa/recovery-codes` take the same body as `/2fa/verify`, so they need a fresh login with both factors.

A code sent to the address that someone just logged in with proves nothing new, so it is not asked for twice.

### Protect your routes

Require a login for a whole module:

```bash
unc generate module orders --fields "total:number" --protected
```

Or protect a single route, by role or by verified address. New users get the role `user`:

```typescript
// Express
router.delete('/:id', requireAuth, requireRole('admin'), handler)
router.post('/', requireAuth, requireVerified, handler)

// Fastify
app.delete('/:id', { onRequest: [requireAuth, requireRole('admin')] }, handler)

// NestJS
@UseGuards(AuthGuard)
@Roles('admin')       // or @Verified()
@Delete(':id')
```

`init` creates a `.env` with random secrets, and git ignores it. Passwords are hashed with scrypt, tokens and codes are stored only as hashes, and secrets of authenticator apps are encrypted.

**Before you go live:**

- Set `NODE_ENV=production`, so session cookies are only sent over HTTPS.
- Set `CORS_ORIGINS` to the websites that may call the API, separated by commas.
- Set `SMTP_URL` and `MAIL_FROM`, and connect an SMS provider if you use phone numbers.
- Anyone can make your app send an SMS by registering a number, and each one costs you money. Set a spending limit at your provider.
- Set `TRUST_PROXY` to the number of proxies in front of the app. Otherwise the rate limit treats all visitors as one.
- The rate limit (10 requests per minute per address) is counted in memory. The limits for codes work the same way. If you run several servers, move them to Redis in `src/auth/rate-limit`.

## Errors and languages

Every error, including unknown routes and malformed JSON, has the same shape:

```json
{
  "success": false,
  "code": "notFound",
  "message": "Event not found",
  "data": []
}
```

`code` is the same in every language. Validation errors are listed in `data`.

Messages are in English. Add Spanish, French or Arabic when you create the project, or later:

```bash
unc init my-api --locales es,fr,ar
unc add --locales ar
```

The API then answers in the language of the request's `Accept-Language` header, validation errors included. To change the wording or translate your model names, edit `src/locales/`. To add another language, copy a file there, for example to `de.ts`, and run `unc generate locale en`.

To throw your own errors, use `AppError` from `@utils`. Plain text is sent as it is:

```typescript
throw new AppError('This event is sold out', 409)
throw new AppError(MESSAGES.notFound('Event'), 404) // translated
```

## Project structure

```
src/
├── adapters/           # External service adapters
├── auth/               # Login, guards and tokens (with --auth)
├── combined-services/  # Logic that spans several models
├── config/             # Environment configuration
├── constants/          # Endpoints, tables, messages
├── contracts/          # Interfaces
├── controllers/        # Request handlers (Express, Fastify)
├── loaders/            # Database and server startup
├── locales/            # Error messages by language
├── middlewares/        # Validation and error handling (Express, Fastify)
├── migrations/         # Table changes (Sequelize)
├── models/             # Database models (Mongoose, Sequelize)
├── routes/             # Route definitions (Express, Fastify)
├── schemas/            # Zod schemas
├── services/           # Business logic and BaseService
├── swagger/            # API docs
├── types/              # Enums and DTO types
└── utils/              # Shared utilities
tests/                  # Tests of every module
```

NestJS projects keep each resource together, for example `src/events/events.module.ts`, `events.controller.ts` and an injectable `events.service.ts`. Shared filters and pipes are in `src/common/`.

Every service extends `BaseService`, so CRUD methods are already there and you only add what is specific to your resource:

```typescript
class EventsService extends BaseService<IEvents, EventCreateDTO> {
  constructor() {
    super(EventsModel, 'Event')
  }
}
```

## Fields

`--fields` takes `name:type`, separated by commas. Quote the whole value:

```bash
unc generate module authors --fields "name:string:unique,bio:text:optional"
unc generate module posts --fields "title:string,price:decimal,status:enum:draft/live,tags:string[],authorId:ref:authors"
```

| Type | Example | Notes |
|---|---|---|
| `string` | `title:string` | Up to 255 characters |
| `text` | `body:text` | Up to 10,000 characters |
| `number` | `rating:number` | With decimals |
| `int` | `stock:int` | Whole numbers |
| `decimal` | `price:decimal` | Exact, for money. Sent as text, such as `"19.99"` |
| `boolean` | `active:boolean` | |
| `date` | `startsAt:date` | Date and time |
| `enum` | `status:enum:draft/live` | One of the listed values |
| `ref` | `authorId:ref:authors` | Belongs to a record of another module. The name ends in `Id` |
| Lists | `tags:string[]` | Also `number[]`, `int[]` and `boolean[]` |

Add `:optional` to allow no value, and `:unique` to refuse duplicates, for example `sku:string:unique:optional`. Without `--fields`, the module gets one `name:string` field.

Generate the module that a `ref` points to first. In projects with auth, `ownerId:ref:users` points to the user.

## Migrations

With Prisma and Sequelize, every generated module comes with a migration. Apply the new ones with:

```bash
npm run db:migrate
```

It asks nothing, so it also works in CI and in Docker. For later changes, use `npx prisma migrate dev` with Prisma, or add a file to `src/migrations/` with Sequelize, where `npm run db:undo` reverts the last one. MongoDB needs no migrations.

## Tests

Every module comes with tests that start your app and call it over HTTP, and with a factory that creates valid records, related ones included:

```bash
npm test
```

They run against `TEST_DATABASE_URL` in `.env`, never against your own data. The Docker database already has it. The tests leave their records there.

## Docker

```bash
docker compose up -d --wait db      # only the database, for development
docker compose up --build    # the database, the migrations and the API
```

Skip these files with `--no-docker`. The passwords in `docker-compose.yml` are for your own computer. Change them before you use it anywhere else.

## Import aliases

TypeScript projects use `@` aliases (`@services`, `@utils`, `@schema`) from `tsconfig.json`. JavaScript projects are native ES modules and use the same names with `#` (`#services`), from `imports` in `package.json`.

## More

- [COMMANDS.md](https://github.com/3mo-tony/uncjs/blob/main/COMMANDS.md): every command, option and error
- [Issues](https://github.com/3mo-tony/uncjs/issues)

## Development

```bash
git clone https://github.com/3mo-tony/uncjs.git
cd uncjs
npm install
npm test   # scaffolds and builds every combination, takes about 40 minutes
npm run build && node scripts/smoke.mjs express-ts-prisma   # only some of them
```

## License

MIT
