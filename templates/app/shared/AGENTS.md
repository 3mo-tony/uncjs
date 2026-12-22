# Working in this project

REST API scaffolded with [unc.js](https://uncjs.vercel.app). `.uncjs.json` records the framework (`express`, `fastify` or `nest`), language, ORM, database, auth and tooling.

## Add a resource

Generate it instead of writing the files by hand:

```bash
npx @3mo.tony/unc.js generate module products --fields "name:string:unique,price:decimal,status:enum:draft/live,categoryId:ref:categories"
npm run db:migrate   # Prisma and Sequelize
```

- Field types: `string`, `text`, `number`, `int`, `decimal`, `boolean`, `date`, `enum:a/b`, `ref:<module>`, and lists such as `string[]`. Options: `:optional`, `:unique`. Always quote `--fields`.
- Names of `ref` fields end in `Id`. Generate the module they point to first. With auth, `ownerId:ref:users` points to the user.
- This creates the model, migration, service, controller, routes, Zod schemas, contract, DTOs, API docs and tests, and serves them at `/api/v1/products`.
- It fails if the module already exists. Edit its files instead.
- To add login options, languages, Docker or linting, commit and run `npx @3mo.tony/unc.js add` with flags such as `--auth jwt`, `--social google`, `--2fa totp`, `--locales fr` or `--docker`. Don't write them by hand.
- Changing fields later: update the model, contract and schema, then add a migration. Prisma: `npx prisma migrate dev --name <change>`. Sequelize: a new file in `src/migrations/` named like the others.
- Add `--protected` to require a logged-in user for every route of the module (projects with auth only).

## Conventions

- Keep business logic in services and HTTP code in controllers.
- Services extend `BaseService` (`src/services/base.service`), which already provides CRUD. Add methods only for custom behavior.
- Logic that spans several models goes in `src/combined-services/`.
- List routes accept `page`, `limit`, `sort`, `include` and filters. What is allowed is set in the module's schema.
- API docs are at `/docs`, built from the Zod schemas in `src/swagger/paths/`. They are off in production.
- `/health`, security headers and CORS (`CORS_ORIGINS`) are already there.
- Each shared folder has an index file that re-exports its files. Update it when adding a file by hand.
- Express and Fastify: controllers are in `src/controllers/`, routes in `src/routes/`.
- NestJS: each resource has its own folder (`src/products/`) with a module, controller and injectable service.

## Errors

- Throw `new AppError(message, statusCode)` from `@utils` for expected errors. The global error handler formats, translates and sends it. Don't catch errors in controllers just to format them.
- `message` is plain text, or an entry of `MESSAGES` from `@constants`, which is translated.
- To add a translated message: add the key to every file in `src/locales/`, then an entry in `src/constants/messages`.
- Add a language with `npx @3mo.tony/unc.js generate locale <es|fr|ar>`. Clients choose one with the `Accept-Language` header.
- Clients should rely on `code`, not on `message`, which changes with the language.

## Auth

Only when `auth` in `.uncjs.json` is not `none`. Everything is in `src/auth/`, served under `/api/v1/auth`.

- `login` in `.uncjs.json` lists what users log in with, how, and which second factors they can turn on. The routes are in the API docs.
- The `User` model already exists. Don't generate a `users` module. To add a user field, change the user model, `auth.types`, `auth.store` and `auth.schema`, and add a migration.
- `authStore` returns a `StoredUser` with secrets. Only send `toProfile(user)` to clients.
- Every way to log in must end in `authService.startLogin(user)`, which asks for the second factor. Never call `createLogin` yourself.
- Express: `requireAuth`, then `requireRole('admin')` or `requireVerified`, from `@auth`. The user is in `req.user`.
- Fastify: the same names, used as `onRequest` hooks.
- NestJS: `@UseGuards(AuthGuard)`, `@Roles('admin')`, `@Verified()` and `@CurrentUser()` from `@auth`.
- Being logged in does not make a record yours. Check ownership in the service.
- Never return `passwordHash`, and never accept `role` from a request body.
- With `jwt` and `passport`, a changed role or verified address shows up in the access token after the next refresh.
- Social logins are on when `GOOGLE_CLIENT_ID` or `APPLE_CLIENT_ID` is set.
- Codes are printed in the log until `SMTP_URL` is set for emails, and a provider is connected in `src/auth/sms` for SMS.

## Imports

- TypeScript: use the aliases in `tsconfig.json`, such as `@services` and `@utils`.
- JavaScript: native ES modules. Aliases start with `#` (`#services`), and relative imports need the full path (`./file.js`).

## Environment

Settings come from `.env`, which git ignores. Variables that are already set win. `src/config/env` lists them all; add new ones there and to `.env.example`.

## Check your work

```bash
npm test        # builds, then runs tests/ against TEST_DATABASE_URL
npm run lint    # when ESLint is enabled
```

Every module has tests in `tests/` and a factory in `tests/factories/`. They call the real app over HTTP. Update them when you change a module.
