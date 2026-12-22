---
name: uncjs
description: Scaffold a new Node.js REST API (Express, Fastify or NestJS) with Mongoose, Prisma or Sequelize on MongoDB, PostgreSQL, MySQL or SQLite, with optional JWT, session or Passport auth, password, OTP, Google and Apple login, and two-factor login, and generate CRUD modules with relations, migrations, API docs and tests, using the unc.js CLI. Use when starting a new Node.js backend or API from scratch, or when working in a project that contains .uncjs.json. Not for adding a backend to an existing project that uses another structure.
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
| `--orm` | `mongoose` (MongoDB), `prisma` or `sequelize` (SQL) | `mongoose` |
| `--database` | `postgres`, `mysql`, `sqlite` (not with `mongoose`) | `postgres` |
| `--auth` | `none`, `jwt`, `session`, `passport` (not with `fastify`) | `none` |
| `--identifiers` | `email`, `phone`, `username` (with email or phone) | `email` |
| `--login` | `password`, `otp` (one-time code) | `password` |
| `--social` | `google`, `apple` (need `email`) | none |
| `--2fa` | `otp`, `totp`, `passkey` (biometrics) | none |
| `--locales` | extra languages for error messages: `es`, `fr`, `ar` | English only |

2. Run it. Always pass `--yes`, so it never waits for input:

```bash
npx @3mo.tony/unc.js init my-api --yes --framework express --orm prisma --auth jwt
```

The login options need `--auth`, and take several values: `--login password,otp`. What is left out is not in the code. Add it later with `add`.

It creates `my-api/`, installs the dependencies, and writes a `.env`. It refuses to write into a folder that is not empty. Don't add `--force` without asking, because it overwrites files with the same name.

3. Start a database: `docker compose up -d --wait db`, or set `DATABASE_URL` in `.env`. SQLite needs neither, so it is the easiest choice for a demo.
4. After adding resources, create the tables with `npm run db:migrate` (not for MongoDB). It never asks anything.

## Add a resource

Run this from the project root, once per resource:

```bash
npx @3mo.tony/unc.js generate module authors --fields "name:string:unique,bio:text:optional"
npx @3mo.tony/unc.js generate module posts --fields "title:string,price:decimal,status:enum:draft/live,tags:string[],authorId:ref:authors"
npm run db:migrate
```

- Types: `string`, `text`, `number`, `int`, `decimal` (money), `boolean`, `date`, `enum:a/b`, `ref:<module>`, and lists such as `string[]`. Options: `:optional`, `:unique`. Always quote `--fields`.
- Names of `ref` fields end in `Id`. Generate the module they point to first. With auth, `ownerId:ref:users` points to the user.
- `--protected` requires a logged-in user (projects with auth).
- It creates the model, migration, service, controller, routes, API docs and tests, and mounts `/api/v1/posts`. Don't write or register them by hand.
- Lists already have paging, sorting, filters and `?include=author`.
- It fails if the module already exists. Edit the files instead.
- With auth, users already exist. Don't generate a `users` module.
- Ownership checks and business rules are not generated. Add them to the service.

## Add login or tools to an existing project

```bash
npx @3mo.tony/unc.js add --auth jwt --social google --2fa totp
npm run db:migrate   # Prisma and Sequelize
```

- Same flags as `init`: `--auth` (only when there is none), `--identifiers`, `--login`, `--social`, `--2fa`, `--locales`, `--docker`, `--eslint`, `--prettier`, `--husky`. Always pass at least one, because without flags it asks.
- Commit first, or pass `--force`. It merges into changed files. If it lists conflicts, resolve the `<<<<<<<` markers.
- Never write auth by hand in these projects. The framework, language, ORM and database cannot be changed.

## Check

```bash
npm test        # builds, then runs the generated tests against TEST_DATABASE_URL
npm run dev     # API docs at http://localhost:3000/docs
```

All options: https://github.com/3mo-tony/uncjs/blob/main/COMMANDS.md
