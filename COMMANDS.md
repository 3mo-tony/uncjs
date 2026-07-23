# Unc.js — Command Reference

Complete reference for all `unc` commands (the Unc.js CLI), options, and flags.

---

## Global usage

```bash
unc [command] [options]
unc --version
unc --help
unc <command> --help
```

| Global option | Description |
|---|---|
| `-V, --version` | Print CLI version |
| `-h, --help` | Show help for the CLI or a specific command |

---

## Command overview

| Command | Alias | Description |
|---|---|---|
| [`init`](#init) | — | Create a new app from the structure template |
| [`generate`](#generate) | `g` | Generate code in an existing project |
| [`generate base-service`](#generate-base-service) | `g base-service` | Generate the ORM base service class |
| [`generate module`](#generate-module) | `g module` | Generate a full CRUD module |

---

## `init`

Create a new backend application from the structure template.

### Syntax

```bash
unc init [name] [options]
```

### Arguments

| Argument | Required | Default | Description |
|---|---|---|---|
| `name` | No | `.` (current directory) | Name of the directory to create the project in |

### Options

| Option | Alias | Default | Description |
|---|---|---|---|
| `--language <language>` | `-l` | *(prompt)* | `ts` or `js` |
| `--orm <orm>` | `-o` | *(prompt)* | `mongoose`, `prisma`, or `sequelize` |
| `--eslint` / `--no-eslint` | — | *(prompt)* | Include or skip ESLint |
| `--prettier` / `--no-prettier` | — | *(prompt)* | Include or skip Prettier |
| `--husky` / `--no-husky` | — | *(prompt)* | Include or skip Husky |
| `--force` | `-f` | `false` | Initialize even if the target directory is not empty |

### Examples

```bash
# Interactive wizard (Nest/Next-style prompts)
unc init my-api

# Non-interactive
unc init my-api --language ts --orm mongoose --eslint --prettier --husky

# Prisma
unc init my-api --language ts --orm prisma --eslint --prettier --no-husky

# Initialize in the current directory
unc init .
```

### What it does

1. Prompts for language, ORM, ESLint, Prettier, and Husky (unless flags are set)
2. Copies the Express app template (`express` × `ts|js`)
3. Writes `.uncjs.json` with full project choices
4. Generates `src/loaders/database.loader.{ts,js}` for the chosen ORM
5. Writes a portable `BaseService` + contracts
6. Adds pagination/filter utils (and `populationBuilder` for Mongoose)
7. For Prisma: writes `prisma/schema.prisma`
8. Applies ESLint / Prettier / Husky overlays when selected
9. Patches `package.json` with ORM- and tooling-specific dependencies
10. Runs `npm install` in the new project (and `prisma generate` when using Prisma)
11. Includes `commit-and-push.bat` / `commit-and-push.sh` for format → lint → commit → push (publishes the branch if it has no upstream)

### Interactive prompts

When flags are omitted:

```
? Which language do you want to use?
  › TypeScript
    JavaScript
? Which ORM do you want to use?
  › Mongoose (MongoDB)
    Prisma
    Sequelize (PostgreSQL)
? Would you like to use ESLint? (Y/n)
? Would you like to use Prettier? (Y/n)
? Would you like to use Husky? (y/N)
```

If the target directory is not empty and `--force` is not set:

```
? Directory "my-api" is not empty. Continue anyway? (y/N)
```

### Output

```
Created express/ts/mongoose app at /path/to/my-api

Next steps:
  cd my-api
  unc generate module events --fields name:string
  npm run dev
```

### Files created

| Path | Description |
|---|---|
| `.uncjs.json` | Project language/framework/ORM/tooling config |
| `package.json` | Dependencies and scripts |
| `tsconfig.json` | TypeScript config with path aliases (TS only) |
| `eslint.config.js` | ESLint flat config (if chosen) |
| `.prettierrc` | Prettier config (if chosen) |
| `.husky/pre-commit` | Husky hook (if chosen) |
| `src/**` | Application folder structure |
| `src/loaders/database.loader.*` | ORM-specific database connection |
| `src/services/base.service.*` | Portable BaseService |
| `src/middlewares/error.middleware.*` | ORM-aware global error handler |
| `commit-and-push.bat` | Windows helper: format, lint, commit, push (publishes branch if needed) |
| `commit-and-push.sh` | Unix helper: same as `.bat` |
| `prisma/schema.prisma` | Prisma schema (Prisma only) |

---

## `generate`

Parent command for all code generation. Must be run **inside** an initialized project (a directory containing `.uncjs.json`).

### Syntax

```bash
unc generate <subcommand> [options]
unc g <subcommand> [options]
```

### Subcommands

| Subcommand | Description |
|---|---|
| [`base-service`](#generate-base-service) | Generate the shared CRUD base service |
| [`module <name>`](#generate-module) | Generate a full resource module |

### Examples

```bash
unc generate base-service
unc g module events --fields name:string
```

---

## `generate base-service`

Generate the ORM-specific `BaseService` class and its contract interfaces. **Required before generating modules.**

### Syntax

```bash
unc generate base-service [options]
unc g base-service [options]
```

### Options

| Option | Alias | Default | Description |
|---|---|---|---|
| `--orm <orm>` | `-o` | From `.uncjs.json` | Override ORM: `mongoose`, `prisma`, or `sequelize` |

### Examples

```bash
# Use ORM from .uncjs.json
unc generate base-service

# Explicitly generate Mongoose base service
unc g base-service --orm mongoose

# Shorthand alias
unc g base-service
```

### What it does

1. Reads ORM from `.uncjs.json` (or `--orm` override)
2. Creates `src/services/base.service.ts`
3. Creates `src/contracts/base-service.interface.ts`
4. Appends exports to `src/services/index.ts` and `src/contracts/index.ts`

### Generated base service methods

| Method | Description |
|---|---|
| `findAll(filter, extraConfig?)` | Paginated list with sort, limit, page, populate |
| `readOne(filter, extraConfig?)` | Find single record with optional not-found error |
| `count(filter)` | Count matching records |
| `create(item, extraConfig?)` | Create a new record |
| `update(filter, item, extraConfig?)` | Update an existing record |
| `delete(filter, extraConfig?)` | Delete a single record |
| `deleteAll(filter, extraConfig?)` | Delete all matching records |

### Output

```
Generated sequelize base service in src/services/base.service.ts
```

### Prerequisites

- Project must be initialized (`unc init`)
- Must be run from the project root (where `.uncjs.json` exists)

---

## `generate module`

Generate a complete CRUD module for a resource. Creates all files needed for a vertical slice and wires them into the existing project.

### Syntax

```bash
unc generate module <name> [options]
unc g module <name> [options]
```

### Arguments

| Argument | Required | Description |
|---|---|---|
| `name` | Yes | Module/resource name (e.g. `events`, `user-profile`, `OrderItem`) |

The CLI normalizes the name automatically:

| Input | Model file | Service | Route path | Constant |
|---|---|---|---|---|
| `events` | `events.model.ts` | `eventsService` | `/events` | `EVENTS` |
| `user-profile` | `user-profile.model.ts` | `userProfileService` | `/user-profile` | `USER_PROFILE` |
| `OrderItem` | `order-item.model.ts` | `orderItemService` | `/order-item` | `ORDER_ITEM` |

### Options

| Option | Alias | Default | Description |
|---|---|---|---|
| `--fields <fields>` | `-f` | `name:string` | Comma-separated field definitions |

### Field syntax

```
fieldName:type[:optional]
```

| Segment | Required | Values |
|---|---|---|
| `fieldName` | Yes | camelCase field name (e.g. `startsAt`, `isActive`) |
| `type` | Yes | `string`, `number`, `boolean`, `date` |
| `optional` | No | Add `:optional` to make the field nullable/optional |

### Field examples

```bash
# Single default field (name)
unc g module events

# Multiple fields
unc g module events --fields name:string,startsAt:date

# With optional field
unc g module events --fields name:string,description:string:optional

# Full example
unc g module products --fields name:string,price:number,isActive:boolean,expiresAt:date,notes:string:optional
```

### Examples

```bash
# Basic module
unc generate module events

# Module with custom fields
unc generate module events --fields "name:string,startsAt:date,description:string:optional"

# Using alias
unc g module orders --fields total:number,status:string
```

### What it does

#### Creates new files

| File | Description |
|---|---|
| `src/models/<name>.model.ts` | Database model (Sequelize `define` or Mongoose `Schema`) |
| `src/services/<name>.service.ts` | Service extending `BaseService` |
| `src/controllers/<name>.controller.ts` | CRUD controller |
| `src/routes/<name>.routes.ts` | Express router |
| `src/contracts/<name>.interface.ts` | Entity interface + create DTO |
| `src/schemas/<name>.schema.ts` | Zod create and update schemas |
| `src/types/dtos/<name>/create-<singular>.dto.ts` | Create request/response types |
| `src/types/dtos/<name>/update-<singular>.dto.ts` | Update request/response types |
| `src/types/dtos/<name>/get-<singular>.dto.ts` | Get one/all response types |
| `src/types/dtos/<name>/delete-<singular>.dto.ts` | Delete response types |
| `src/types/dtos/<name>/index.ts` | DTO barrel export |

#### Updates existing files

| File | Change |
|---|---|
| `src/models/index.ts` | Adds model export |
| `src/services/index.ts` | Adds service export |
| `src/controllers/index.ts` | Adds controller export |
| `src/contracts/index.ts` | Adds interface export |
| `src/schemas/index.ts` | Adds schema export |
| `src/types/dtos/index.ts` | Adds DTO folder export |
| `src/constants/endpoints.ts` | Adds `GENERAL_ENDPOINTS.<NAME>` and `<NAME>_ENDPOINTS` |
| `src/constants/tables.ts` | Adds `Tables.<Name>` (Sequelize only) |
| `src/routes/index.ts` | Imports and mounts the new router |

#### Generated API endpoints

For a module named `events`, these routes are registered under `/api/v1/events`:

| Method | Path | Handler |
|---|---|---|
| `POST` | `/` | `create` |
| `GET` | `/` | `getAll` |
| `GET` | `/:id` | `getOne` |
| `PATCH` | `/:id` | `update` |
| `DELETE` | `/:id` | `delete` |

### Output

```
Generated sequelize module "events"
Created:
  - src/models/events.model.ts
  - src/services/events.service.ts
  - src/controllers/events.controller.ts
  - src/routes/events.routes.ts
  - src/contracts/events.interface.ts
  - src/schemas/events.schema.ts
  - src/types/dtos/events/create-event.dto.ts
  - src/types/dtos/events/update-event.dto.ts
  - src/types/dtos/events/get-event.dto.ts
  - src/types/dtos/events/delete-event.dto.ts
  - src/types/dtos/events/index.ts
```

### Prerequisites

| Requirement | Error if missing |
|---|---|
| `.uncjs.json` exists | `Missing .uncjs.json. Run "unc init" first.` |
| `src/services/base.service.ts` exists | `Base service not found. Run "unc generate base-service" first.` |

### Idempotency

Re-running `generate module` for the same name will **overwrite** generated files. Barrel exports and constants are only appended if the entry does not already exist.

---

## Full workflow example

### Sequelize + PostgreSQL

```bash
# Step 1: Create project
unc init shop-api --orm sequelize
cd shop-api
npm install

# Step 2: Generate base service
unc generate base-service

# Step 3: Generate modules
unc g module products --fields name:string,price:number,isActive:boolean
unc g module orders --fields total:number,status:string
unc g module customers --fields email:string,name:string

# Step 4: Run
npm run dev
```

### Mongoose + MongoDB

```bash
unc init blog-api --language ts --orm mongoose --eslint --prettier
cd blog-api
npm install
unc g module posts --fields title:string,content:string,published:boolean
npm run dev
```

---

## Error reference

| Error | Cause | Fix |
|---|---|---|
| `Missing .uncjs.json` | Not in an initialized project | Run `init` or `cd` into the project root |
| `Base service not found` | Module generated before base service / init incomplete | Re-run `init` or `generate base-service` |
| `Unsupported ORM "..."` | Invalid `--orm` value | Use `mongoose`, `prisma`, or `sequelize` |
| `Invalid field definition` / `Invalid fields` | Malformed `--fields` value | Use `name:type` or `name:type:optional`. On PowerShell, quote: `--fields "a:string,b:date"` |
| `Unsupported field type` | Unknown type in `--fields` | Use `string`, `number`, `boolean`, or `date` |
| `Could not find object Tables in ...` | `tables.ts` was modified manually | Restore `export const Tables = { ... } as const` format |
| `Directory is not empty` | Target folder has existing files | Use `--force` or choose an empty directory |

---

## CLI development commands

These are for working on `unc` itself, not generated apps:

| Command | Description |
|---|---|
| `npm run build` | Compile TypeScript to `dist/` |
| `npm run dev` | Run CLI with `tsx` (for testing) |
| `npm link` | Link CLI globally for local testing |

### Testing locally without global install

```bash
cd unc.js
npm run build
node dist/index.js init ../my-test-api --language ts --orm sequelize --force
cd ../my-test-api
node ../unc.js/dist/index.js g module events --fields name:string
```

---

## Version

Current CLI version: **1.0.4**

Check your installed version:

```bash
unc --version
```
