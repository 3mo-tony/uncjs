# unc.js

Scaffold a production-style Node.js REST API and generate full CRUD modules from the command line.

**unc.js** (the `unc` command, like Nest's `nest`) creates **Express**, **Fastify** or **NestJS** projects in TypeScript or JavaScript, wired to **Mongoose**, **Prisma** or **Sequelize**, with optional **JWT**, **session** or **Passport** authentication.

```bash
npx @3mo.tony/unc.js init my-api --yes --framework express --orm prisma --auth jwt
cd my-api
npx @3mo.tony/unc.js generate module events --fields "name:string,startsAt:date"
```

That gives you a layered project with a validated `/api/v1/events` CRUD API.

| | Options |
|---|---|
| Framework | `express` (default), `fastify`, `nest` |
| Language | `ts` (default), `js` (Express and Fastify) |
| ORM | `mongoose` (default), `prisma`, `sequelize` |
| Auth | `none` (default), `jwt`, `session`, `passport` (Express and NestJS) |
| Error languages | English, plus `es`, `fr`, `ar` |
| Tooling | ESLint, Prettier, Husky |

Website: [uncjs.vercel.app](https://uncjs.vercel.app)

## When to use it

- You are starting a REST API and want models, services, controllers, validation and error handling already in place.
- You want the same project layout whichever framework or ORM you pick.
- You want login, registration and protected routes from the start.
- You want new resources generated and mounted for you instead of copying files.

It does not generate GraphQL APIs, or Sequelize migrations for your own modules. It needs Node.js 22.12 or newer.

## Installation

```bash
npm install -g @3mo.tony/unc.js   # then use the `unc` command
```

Or run it without installing: `npx @3mo.tony/unc.js <command>`. To only create a project, `npm create uncjs@latest my-api` does the same as `init`.

## Quick start

```bash
# 1. Create a project (asks for framework, language, ORM, auth, error languages and tooling)
unc init events-api
cd events-api

# 2. Generate a CRUD module
unc generate module events --fields "name:string,startsAt:date,description:string:optional"

# 3. Set DATABASE_URL in .env, then start
npm run dev
```

With Prisma, run `npx prisma migrate dev` after generating a module. With Sequelize, create the table yourself; the auth tables are in `migrations/001-auth.sql`.

Without prompts, for scripts and CI. Anything you don't set uses the default:

```bash
unc init events-api --yes --framework fastify --language ts --orm sequelize
```

## Using unc.js with AI coding agents

unc.js works without a person at the keyboard:

- `init --yes` never prompts. Prompts are also skipped when there is no interactive terminal.
- `generate module` never prompts.
- Failed commands print a one-line error and exit with a non-zero code.
- Every project includes an `AGENTS.md` (and a `CLAUDE.md` that points to it) describing the layout, the conventions and how to add modules.

Teach your agent to use it, in Claude Code, Cursor, Codex, Copilot and others:

```bash
npx skills add 3mo-tony/uncjs
```

Or add this to your own `AGENTS.md` or `CLAUDE.md`:

```
For new Node.js REST APIs, scaffold with `npx @3mo.tony/unc.js init <name> --yes --framework <express|fastify|nest> --orm <mongoose|prisma|sequelize> --auth <none|jwt|session|passport>`,
and add resources with `npx @3mo.tony/unc.js generate module <name> --fields "field:type"`.
```

## Generated API

`unc generate module events` serves these routes under `/api/v1/events`:

| Method | Path | Action |
|---|---|---|
| `POST` | `/` | Create |
| `GET` | `/` | List (first 10 with Mongoose and Prisma) |
| `GET` | `/:id` | Get one |
| `PATCH` | `/:id` | Update |
| `DELETE` | `/:id` | Delete |

Request bodies are validated with Zod. Invalid input returns a 400, a missing record a 404, and a duplicate value a 409. Unknown fields are dropped.

## Authentication

Choose it when you create the project with `--auth`:

| Option | How it works | Good for |
|---|---|---|
| `jwt` | 15-minute access token, plus a 30-day refresh token that is replaced each time it is used | Mobile apps, SPAs, other services |
| `session` | Login kept in the database, with an `HttpOnly` cookie | Websites on the same domain as the API |
| `passport` | Same tokens as `jwt`, through Passport strategies | Adding Google, GitHub and other logins later |
| `none` | No authentication | |

All three come with a `User` model (name, email, role, verified email, dates) and these routes under `/api/v1/auth`:

| Method | Path | Action |
|---|---|---|
| `POST` | `/register` | Create an account, log in, and send a verification email |
| `POST` | `/login` | Log in |
| `POST` | `/refresh` | Get new tokens (`jwt` and `passport`) |
| `POST` | `/logout` | Log out |
| `POST` | `/logout-all` | Log out every device |
| `POST` | `/verify-email` | Verify the email address with the emailed token |
| `POST` | `/resend-verification` | Send the verification email again |
| `POST` | `/forgot-password` | Email a password reset link |
| `POST` | `/reset-password` | Choose a new password with the emailed token |
| `POST` | `/change-password` | Change the password and log out all other devices |
| `GET` | `/me` | The logged-in user |
| `PATCH` | `/me` | Update the profile |

Require a login for a whole module:

```bash
unc generate module orders --fields "total:number" --protected
```

Or protect a single route, by role or by verified email. New users get the role `user`:

```typescript
// Express
router.delete('/:id', requireAuth, requireRole('admin'), handler)
router.post('/', requireAuth, requireVerifiedEmail, handler)

// Fastify
app.delete('/:id', { onRequest: [requireAuth, requireRole('admin')] }, handler)

// NestJS
@UseGuards(AuthGuard)
@Roles('admin')       // or @VerifiedEmail()
@Delete(':id')
```

`init` creates a `.env` with a random `JWT_SECRET`, and git ignores it. Passwords are hashed with scrypt, and all tokens are stored only as hashes.

**Before you go live:**

- Set `NODE_ENV=production`, so session cookies are only sent over HTTPS.
- Set `SMTP_URL`, `MAIL_FROM` and `APP_URL` (your frontend, which the emailed links open). Until then, emails are printed in the log.
- Set `TRUST_PROXY` to the number of proxies in front of the app. Otherwise the rate limit treats all visitors as one.
- The rate limit (10 requests per minute per address) is counted in memory. If you run several servers, move it to Redis in `src/auth/rate-limit`.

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
unc generate locale ar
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
├── locales/            # Error messages by language
├── loaders/            # Database and server startup
├── middlewares/        # Validation and error handling (Express, Fastify)
├── models/             # Database models (Mongoose, Sequelize)
├── routes/             # Route definitions (Express, Fastify)
├── schemas/            # Zod schemas
├── services/           # Business logic and BaseService
├── types/              # Enums and DTO types
└── utils/              # Shared utilities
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

| Type | Mongoose | Prisma | Sequelize | Zod |
|---|---|---|---|---|
| `string` | `String` | `String` | `STRING` | `z.string()` |
| `number` | `Number` | `Float` | `DOUBLE` | `z.number()` |
| `boolean` | `Boolean` | `Boolean` | `BOOLEAN` | `z.boolean()` |
| `date` | `Date` | `DateTime` | `DATE` | `z.coerce.date()` |

Add `:optional` for optional fields, and quote the whole value. If `--fields` is omitted, the module gets one `name:string` field.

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
npm test   # scaffolds and builds every combination, takes about 15 minutes
npm run build && node scripts/smoke.mjs express-ts-prisma   # only some of them
```

## License

MIT
