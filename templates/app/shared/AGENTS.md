# Working in this project

REST API scaffolded with [unc.js](https://uncjs.vercel.app). `.uncjs.json` records the framework (`express`, `fastify` or `nest`), language, ORM, auth and tooling.

## Add a resource

Generate it instead of writing the files by hand:

```bash
npx @3mo.tony/unc.js generate module products --fields "name:string,price:number,notes:string:optional"
```

- Field types: `string`, `number`, `boolean`, `date`. Always quote `--fields`.
- This creates the model, service, controller, routes, Zod schemas, contract and DTOs, and serves them at `/api/v1/products`.
- Running it again for the same name overwrites that module's files.
- Prisma: the model is added to `prisma/schema.prisma`. Run `npx prisma migrate dev` afterwards.
- Sequelize: no migration is generated, so create the table yourself.
- Add `--protected` to require a logged-in user for every route of the module (projects with auth only).

## Conventions

- Keep business logic in services and HTTP code in controllers.
- Services extend `BaseService` (`src/services/base.service`), which already provides CRUD. Add methods only for custom behavior.
- Logic that spans several models goes in `src/combined-services/`.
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

- The `User` model already exists, with registration, login, email verification, password reset and profile. Don't generate a `users` module. To add a user field, change the user model, `auth.types`, `auth.store` and `auth.schema`.
- Express: `requireAuth`, then `requireRole('admin')` or `requireVerifiedEmail`, from `@auth`. The user is in `req.user`.
- Fastify: the same names, used as `onRequest` hooks.
- NestJS: `@UseGuards(AuthGuard)`, `@Roles('admin')`, `@VerifiedEmail()` and `@CurrentUser()` from `@auth`.
- Being logged in does not make a record yours. Check ownership in the service.
- Never return `passwordHash`, and never accept `role` from a request body.
- With `jwt` and `passport`, a changed role or verified email shows up in the access token after the next refresh.
- Sequelize: create the tables with `migrations/001-auth.sql`. Prisma: `npx prisma migrate dev`.
- Without `SMTP_URL`, emails are printed in the log. Their text is in `mailer`.

## Imports

- TypeScript: use the aliases in `tsconfig.json`, such as `@services` and `@utils`.
- JavaScript: native ES modules. Aliases start with `#` (`#services`), and relative imports need the full path (`./file.js`).

## Environment

Settings come from `.env`, which git ignores. Variables that are already set win. `src/config/env` lists them all; add new ones there and to `.env.example`.

## Check your work

```bash
npm run build   # TypeScript only
npm run lint    # when ESLint is enabled
```
