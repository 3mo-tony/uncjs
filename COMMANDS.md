# unc.js command reference

Every `unc` command, option and error. Three ways to run them:

| | Create a project | Other commands |
|---|---|---|
| Installed (`npm i -g @3mo.tony/unc.js`) | `unc init my-api` | `unc add`, `unc generate module events` |
| Not installed | `npx @3mo.tony/unc.js init my-api` | `npx @3mo.tony/unc.js add` |
| `create-uncjs` | `npm create uncjs@latest my-api` | `npx create-uncjs add` |

All take the same options. After `npm create`, put `--` before them: `npm create uncjs@latest my-api -- --yes --orm prisma`. `pnpm`, `yarn` and `bun` don't need it. `npm create uncjs@latest` without a name asks for one, while `unc init` uses the current folder.

| Command | Alias | Description |
|---|---|---|
| [`unc init`](#init) | | Create a new project |
| [`unc generate module`](#generate-module) | `unc g module` | Generate a CRUD module |
| [`unc add`](#add) | | Add login options, languages, Docker or tools to a project |
| [`unc generate locale`](#generate-locale) | `unc g locale` | Add languages for error messages |
| [`unc generate base-service`](#generate-base-service) | `unc g base-service` | Regenerate the shared base service |
| `unc --version` | `-V` | Print the CLI version |
| `unc <command> --help` | `-h` | Show help |

Failed commands print a one-line error and exit with code 1.

## `init`

```bash
unc init [name] [options]
```

`name` is the folder to create. It defaults to the current folder.

| Option | Alias | Default | Description |
|---|---|---|---|
| `--framework <framework>` | `-w` | `express` | `express`, `fastify` or `nest` |
| `--language <language>` | `-l` | `ts` | `ts` or `js`. NestJS is TypeScript only |
| `--orm <orm>` | `-o` | `mongoose` | `mongoose`, `prisma` or `sequelize` |
| `--database <database>` | `-d` | `postgres` | `postgres`, `mysql` or `sqlite`, with Prisma and Sequelize. Mongoose always uses MongoDB |
| `--auth <auth>` | `-a` | `none` | `none`, `jwt`, `session` or `passport`. Passport is not available for Fastify |
| `--identifiers <list>` | | `email` | What users log in with: `email`, `phone`, `username`. At least email or phone |
| `--login <list>` | | `password` | `password`, `otp` |
| `--social <list>` | | none | `google`, `apple`. Needs `email` in `--identifiers` |
| `--2fa <list>` | | none | Two-factor methods that users can turn on: `otp`, `totp`, `passkey` (or `biometrics`) |
| `--locales <locales>` | | `en` | Extra languages for error messages: `es`, `fr`, `ar`. English is always included |
| `--docker` / `--no-docker` | | on | Include or skip `Dockerfile` and `docker-compose.yml` |
| `--eslint` / `--no-eslint` | | on | Include or skip ESLint |
| `--prettier` / `--no-prettier` | | on | Include or skip Prettier |
| `--husky` / `--no-husky` | | off | Include or skip Husky |
| `--yes` | `-y` | | Don't ask; use the defaults for anything not set |
| `--force` | `-f` | | Continue even if the folder is not empty. Files with the same name are overwritten |

You are asked about anything you don't set. With `--yes`, or when there is no interactive terminal, the defaults are used instead.

```bash
# Interactive
unc init my-api

# No prompts
unc init my-api --yes

# NestJS with Prisma
unc init my-api --yes --framework nest --orm prisma

# Sequelize with MySQL
unc init my-api --yes --orm sequelize --database mysql

# With JWT authentication
unc init my-api --yes --orm prisma --auth jwt

# Phone number and code, with an authenticator app or biometrics as second factor
unc init my-api --yes --auth jwt --identifiers phone --login otp --2fa totp,passkey

# Error messages in English, Spanish and Arabic
unc init my-api --yes --locales es,ar

# Fastify in plain JavaScript
unc init my-api --yes --framework fastify --language js
```

`init` writes the project, saves your choices in `.uncjs.json`, creates `.env` (an existing one is kept) and `.env.example`, and runs `npm install` (plus `prisma generate` with Prisma). With auth, the migration of the user tables is included.

## `add`

```bash
unc add [options]
```

Adds to an existing project what you left out of `init`. Run it from the project root. Without options, it asks what to add, and only offers what is missing.

| Option | Adds |
|---|---|
| `--auth <jwt\|session\|passport>` | Login and users, when the project has no auth. The kind cannot be changed afterwards |
| `--identifiers <list>` | `email`, `phone`, `username` |
| `--login <list>` | `password`, `otp` |
| `--social <list>` | `google`, `apple` |
| `--2fa <list>` | `otp`, `totp`, `passkey` (or `biometrics`) |
| `--locales <list>` | `es`, `fr`, `ar` |
| `--docker`, `--eslint`, `--prettier`, `--husky` | The files and packages of that tool |
| `--force`, `-f` | Run even with uncommitted changes |

```bash
unc add --auth session
unc add --identifiers phone --login otp --2fa totp,passkey
unc add --docker --locales ar
```

What you list is added to what the project has, so `--login otp` keeps the password login.

It compares a fresh project before and after the change, and merges the difference into your files with git. Files where you changed the same lines are listed, with both versions between `<<<<<<<` and `>>>>>>>`. A `Dockerfile` or other settings file that you made yourself is kept as it is. New settings are added at the end of `.env`.

Prisma and Sequelize get a migration for the new columns. Run `npm run db:migrate` afterwards. The framework, language, ORM and database cannot be changed.

## `generate module`

```bash
unc generate module <name> [--fields "<fields>"] [--protected]
```

Run it from the project root, where `.uncjs.json` is. It needs a project created with unc.js 1.1.0 or newer.

| Name you pass | Files | Route |
|---|---|---|
| `events` | `events.*.ts` | `/api/v1/events` |
| `user-profiles` | `user-profiles.*.ts` | `/api/v1/user-profiles` |
| `OrderItems` | `order-items.*.ts` | `/api/v1/order-items` |

### Fields

`--fields` (`-f`) takes `name:type[:option...]`, separated by commas. Quote the whole value, which PowerShell requires. The default is `name:string`.

| Type | Meaning |
|---|---|
| `string`, `text` | Up to 255 characters, or up to 10,000 |
| `number`, `int`, `decimal` | With decimals, whole, or exact (for money, sent as text) |
| `boolean`, `date` | |
| `enum:a/b/c` | One of the listed values. `|` works too, except in Windows terminals |
| `ref:<module>` | A record of another module. The field name must end in `Id` |
| `string[]`, `number[]`, `int[]`, `boolean[]` | Lists |

Options: `optional` and `unique`.

```bash
unc g module authors --fields "name:string:unique"
unc g module posts --fields "title:string,price:decimal,status:enum:draft/live,tags:string[],authorId:ref:authors,parentId:ref:posts:optional"
```

A record that others refer to cannot be removed from the database (Prisma, Sequelize). Mongoose and Prisma only mark deleted records, so their unique values stay taken.

### Protected modules

`--protected` (`-p`) requires a logged-in user for every route of the module. It needs a project created with `--auth`.

```bash
unc g module orders --fields "total:number" --protected
```

### Files created

| File | Frameworks |
|---|---|
| `src/models/<name>.model` | All (Mongoose and Sequelize) |
| `prisma/schema.prisma` | All (Prisma: the model is appended) |
| `src/contracts/<name>.interface` | All |
| `src/schemas/<name>.schema` | All |
| `src/types/dtos/<name>/` | All |
| `src/swagger/paths/<name>.paths` | All |
| `src/migrations/<time>-create-<name>` | All (Sequelize) |
| `prisma/migrations/<time>_create_<name>/` | All (Prisma) |
| `tests/<name>.test`, `tests/factories/<name>.factory` | All |
| `src/services/<name>.service` | Express, Fastify |
| `src/controllers/<name>.controller` | Express, Fastify |
| `src/routes/<name>.routes` | Express, Fastify |
| `src/<name>/<name>.module`, `.controller`, `.service` | NestJS |

The module is also registered for you: in `src/routes/index` for Express and Fastify, and in `src/app.module.ts` for NestJS.

If the module already exists, nothing is changed and the command fails.

### After generating

Prisma and Sequelize: run `npm run db:migrate` to create the table.

## `generate locale`

```bash
unc generate locale <es|fr|ar...>
```

Adds translated error messages to an existing project, for example `unc g locale fr ar`. Files that already exist in `src/locales/` are kept, so your own wording is safe. It also picks up languages you added by hand, such as `src/locales/de.ts`.

## `generate base-service`

```bash
unc generate base-service [--orm <orm>]
```

`init` already creates the base service. Use this to restore it or update it to the current version. It overwrites `base.service`, its interface, the pagination helpers and the database error mapping.

| Method | Description |
|---|---|
| `findAll(filter, config?)` | List records with paging and sorting |
| `list(query)` | One page, for a query checked by a list schema. Used by `GET /` |
| `readOne(filter, config?)` | Get one record, optionally failing if it is missing |
| `count(filter)` | Count records |
| `create(data, config?)` | Create a record |
| `update(filter, data, config?)` | Update a record |
| `delete(filter, config?)` | Delete a record. A soft delete with Mongoose and Prisma |
| `deleteAll(filter, config?)` | Delete all matching records |

## Errors

| Error | Fix |
|---|---|
| `Missing .uncjs.json` | Run `unc init`, or `cd` into the project root |
| `Base service not found` | Run `unc generate base-service` |
| `Unsupported framework`, `ORM`, `language`, `auth` or `locale` | Use one of the values listed above |
| `NestJS projects are TypeScript only` | Use `--language ts` |
| `Passport is not available for Fastify` | Use `--auth jwt` or `--auth session` |
| `--protected needs a project created with --auth` | Create the project with `--auth` |
| `Module ... already exists` | Edit its files, or delete them first |
| `... refers to the module ..., which does not exist` | Generate that module first |
| `Commit your changes first` | Commit or stash, so that you can review what `add` changes. Or use `--force` |
| `This project uses --auth ..., which cannot be changed` | Leave `--auth` out |
| `This project has its own "users" module` | Auth comes with a `User` model. Rename or remove yours before `unc add --auth` |
| `--identifiers needs email or phone` | Add one of them. Usernames cannot receive codes |
| `--social needs email in --identifiers` | Add `email` |
| `... is already part of the auth feature` | Extend the user model instead of generating `users` |
| `Connect an SMS provider in src/auth/sms` | In production, SMS codes are never logged. Fill in that file |
| `Set TOTP_KEY to a random value` | As `JWT_SECRET`. Keep it, or authenticator apps stop working |
| `Set JWT_SECRET to a random value` | Set it in `.env`: `openssl rand -base64 32` |
| `npm did not pass on --...` | Put `--` before the options: `npm create uncjs@latest my-api -- --orm prisma` |
| `Directory ... is not empty` | Choose another folder or add `--force` |
| `Invalid field` | See [Fields](#fields), and quote the value |
| `Invalid module name` | Use letters, digits and dashes, such as `order-items` |
| `Mongoose only works with MongoDB` | Add `--orm prisma` or `--orm sequelize` |
| `Warning: the migration could not be created` | Prisma could not download its engine. Run the command shown when you are online |
| `Could not find object ...` | Restore the `export const Tables = { ... }` format in that file |
| `Could not find "// Mount routes"` | Put the comment back in `src/routes/index`, or add the line shown in the error |
| `This project was created before unc.js 1.1.0` | Create a new project, or run `npx @3mo.tony/unc.js@1.0 generate ...` |
