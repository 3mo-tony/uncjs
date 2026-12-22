# unc.js command reference

Every `unc` command, option and error. Without a global install, replace `unc` with `npx @3mo.tony/unc.js`.

| Command | Alias | Description |
|---|---|---|
| [`unc init`](#init) | | Create a new project |
| [`unc generate module`](#generate-module) | `unc g module` | Generate a CRUD module |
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
| `--auth <auth>` | `-a` | `none` | `none`, `jwt`, `session` or `passport`. Passport is not available for Fastify |
| `--locales <locales>` | | `en` | Extra languages for error messages: `es`, `fr`, `ar`. English is always included |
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

# With JWT authentication
unc init my-api --yes --orm prisma --auth jwt

# Error messages in English, Spanish and Arabic
unc init my-api --yes --locales es,ar

# Fastify in plain JavaScript
unc init my-api --yes --framework fastify --language js
```

`init` writes the project, saves your choices in `.uncjs.json`, creates `.env` (an existing one is kept) and `.env.example`, and runs `npm install` (plus `prisma generate` with Prisma).

## `generate module`

```bash
unc generate module <name> [--fields "<fields>"] [--protected]
```

Run it from the project root, where `.uncjs.json` is.

| Name you pass | Files | Route |
|---|---|---|
| `events` | `events.*.ts` | `/api/v1/events` |
| `user-profiles` | `user-profiles.*.ts` | `/api/v1/user-profiles` |
| `OrderItems` | `order-items.*.ts` | `/api/v1/order-items` |

### Fields

`--fields` (`-f`) takes a comma-separated list of `name:type` or `name:type:optional`. Types are `string`, `number`, `boolean` and `date`. Quote the whole value, which PowerShell requires. The default is `name:string`.

```bash
unc g module products --fields "name:string,price:number,isActive:boolean,notes:string:optional"
```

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
| `src/services/<name>.service` | Express, Fastify |
| `src/controllers/<name>.controller` | Express, Fastify |
| `src/routes/<name>.routes` | Express, Fastify |
| `src/<name>/<name>.module`, `.controller`, `.service` | NestJS |

The module is also registered for you: in `src/routes/index` for Express and Fastify, and in `src/app.module.ts` for NestJS.

Running the command again for the same name **overwrites** these files. Exports, routes and Prisma models that already exist are left alone.

### After generating

- **Prisma:** run `npx prisma migrate dev`.
- **Sequelize:** create the table yourself. No migration is generated, except `migrations/001-auth.sql` for the auth tables.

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
| `... is already part of the auth feature` | Extend the user model instead of generating `users` |
| `Set JWT_SECRET to a random value` | Set it in `.env`: `openssl rand -base64 32` |
| `Directory ... is not empty` | Choose another folder or add `--force` |
| `Invalid field definition` | Use `name:type` or `name:type:optional`, and quote the value |
| `Could not find object ...` | Restore the `export const Tables = { ... }` format in that file |
| `Could not find "// Mount routes"` | Put the comment back in `src/routes/index`, or add the line shown in the error |
| `JavaScript projects created before unc.js 1.1.0 are not supported` | Create a new project |
