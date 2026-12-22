---
name: uncjs
description: Scaffold a new Node.js REST API (Express, Fastify or NestJS) with Mongoose, Prisma or Sequelize and optional JWT, session or Passport auth, and generate CRUD modules, using the unc.js CLI. Use when starting a new Node.js backend or API from scratch, or when working in a project that contains .uncjs.json. Not for adding a backend to an existing project that uses another structure.
---

# unc.js

`@3mo.tony/unc.js` is a CLI that creates a layered REST API and generates working CRUD modules. It needs Node.js 22.12 or newer.

## Existing project

If `.uncjs.json` exists, read `AGENTS.md` in the project root first and go to "Add a resource".

## Create a project

1. Settle the choices. Use what the user said, or what the surrounding code shows. Ask only if a choice matters and is unclear.

| Option | Values | Default |
|---|---|---|
| `--framework` | `express`, `fastify`, `nest` | `express` |
| `--language` | `ts`, `js` (not with `nest`) | `ts` |
| `--orm` | `mongoose` (MongoDB), `prisma` or `sequelize` (PostgreSQL) | `mongoose` |
| `--auth` | `none`, `jwt`, `session`, `passport` (not with `fastify`) | `none` |
| `--locales` | extra languages for error messages: `es`, `fr`, `ar` | English only |

2. Run it. Always pass `--yes`, so it never waits for input:

```bash
npx @3mo.tony/unc.js init my-api --yes --framework express --orm prisma --auth jwt
```

It creates `my-api/`, installs the dependencies, and writes a `.env`. It refuses to write into a folder that is not empty. Don't add `--force` without asking, because it overwrites files with the same name.

3. Set `DATABASE_URL` in `.env`.
4. Create the tables. Prisma: `npx prisma migrate dev`. Sequelize with auth: run `migrations/001-auth.sql`. MongoDB: nothing to do.

## Add a resource

Run this from the project root, once per resource:

```bash
npx @3mo.tony/unc.js generate module products --fields "name:string,price:number,notes:string:optional"
```

- Types: `string`, `number`, `boolean`, `date`. Always quote `--fields`.
- `--protected` requires a logged-in user (projects with auth).
- It creates the files and mounts `/api/v1/products`. Don't write or register them by hand.
- Running it again for the same name overwrites that module, so generate first and customize after.
- With auth, users already exist. Don't generate a `users` module.
- Relations, extra validation and ownership checks are not generated. Add them to the model, schema and service.
- Prisma: run `npx prisma migrate dev` again. Sequelize: create the table yourself.

## Check

```bash
npm run build   # TypeScript only
npm run dev
```

All options: https://github.com/3mo-tony/uncjs/blob/main/COMMANDS.md
