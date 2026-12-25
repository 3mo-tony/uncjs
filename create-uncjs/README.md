# create-uncjs

Create a Node.js REST API with login, migrations, tests, Docker and API docs already in place.

```bash
npm create uncjs@latest
```

It asks for a name and your stack, writes the project and installs the packages. `pnpm create uncjs`, `yarn create uncjs` and `bun create uncjs` work too. The project itself uses npm.

## What you choose

| | Options | Flag |
|---|---|---|
| Framework | **Express**, Fastify, NestJS | `--framework express`, `fastify`, `nest` |
| Language | **TypeScript**, JavaScript (Express and Fastify) | `--language ts`, `js` |
| ORM | **Mongoose**, Prisma, Sequelize | `--orm mongoose`, `prisma`, `sequelize` |
| Database | MongoDB with Mongoose. **PostgreSQL**, MySQL or SQLite with the others | `--database postgres`, `mysql`, `sqlite` |
| Auth | **None**, JWT, session, Passport (Express and NestJS) | `--auth none`, `jwt`, `session`, `passport` |
| Log in with | **Email**, phone, username | `--identifiers email,phone,username` |
| Log in by | **Password**, one-time code | `--login password,otp` |
| Social login | Google, Apple | `--social google,apple` |
| Two-factor login | One-time code, authenticator app, biometrics | `--2fa otp,totp,passkey` |
| Error languages | **English**, Spanish, French, Arabic | `--locales es,fr,ar` |
| Tools | **Docker, ESLint, Prettier**, Husky | `--no-docker`, `--no-eslint`, `--no-prettier`, `--husky` |
| Don't ask | Use the default for what is not set | `--yes` |
| Folder with files in it | Overwrites files with the same name | `--force` |

Defaults are in bold. Only the framework, language, ORM and database are fixed. You can add the rest later with `npx create-uncjs add`.

## Without questions

For scripts, CI and AI agents. **npm needs the extra `--`** before the options:

```bash
npm create uncjs@latest my-api -- --yes --orm prisma --database sqlite --auth jwt
```

With `pnpm`, `yarn` and `bun`, leave the `--` out. Use `.` as the name for the current folder.

## Run it

```bash
cd my-api
docker compose up -d --wait db   # PostgreSQL, MySQL or MongoDB. Not needed for SQLite
npm run db:migrate               # Prisma and Sequelize
npm run dev                      # API docs at http://localhost:3000/docs
```

## Every `unc` command

`create-uncjs` does everything [`@3mo.tony/unc.js`](https://www.npmjs.com/package/@3mo.tony/unc.js) does. Run these inside a project:

| You want | Command |
|---|---|
| A CRUD module | `npx create-uncjs generate module products --fields "name:string:unique,price:decimal"` |
| The same, only for logged-in users | add `--protected` |
| Whatever you left out at the start | `npx create-uncjs add` asks, or `npx create-uncjs add --social google --2fa totp` |
| Another language for errors | `npx create-uncjs generate locale ar` |
| The shared base service again | `npx create-uncjs generate base-service` |

A module comes with its model, migration, validation, service, controller, routes, API docs and tests. After `add` or a new module, run `npm run db:migrate` with Prisma and Sequelize.

`add` merges into the code you already have, so commit first. Your users keep their accounts.

Field types: `string`, `text`, `number`, `int`, `decimal`, `boolean`, `date`, `enum:draft/live`, `ref:<module>`, and lists such as `string[]`. Add `:optional` or `:unique` at the end. The name of a `ref` field ends in `Id`: `authorId:ref:authors`.

Prefer the short `unc` command? `npm install -g @3mo.tony/unc.js`.

## With an AI agent

Teach Claude Code, Cursor, Codex, Copilot and others to use it:

```bash
npx skills add 3mo-tony/uncjs
```

Then ask for "a new API with Google login" or "a products module", and the agent runs the command instead of writing every file. Each project also has an `AGENTS.md` and a `CLAUDE.md` with its conventions.

## More

- [Website and docs](https://uncjs.vercel.app/docs)
- [Every command and option](https://github.com/3mo-tony/uncjs/blob/main/COMMANDS.md)
- [Report a problem](https://github.com/3mo-tony/uncjs/issues)

It needs Node.js 22.12 or newer. MIT license.
