# create-uncjs

Create a Node.js REST API with [unc.js](https://www.npmjs.com/package/@3mo.tony/unc.js):

```bash
npm create uncjs@latest my-api
```

Choose Express, Fastify or NestJS, TypeScript or JavaScript, Mongoose, Prisma or Sequelize, MongoDB, PostgreSQL, MySQL or SQLite, and JWT, session, Passport or no auth, with password, OTP, Google, Apple and two-factor login.

Without prompts, for scripts and AI agents (note the extra `--`):

```bash
npm create uncjs@latest my-api -- --yes --framework express --orm prisma --auth jwt
```

This is the same as `npx @3mo.tony/unc.js init`. All options are in the [command reference](https://github.com/3mo-tony/uncjs/blob/main/COMMANDS.md).

Then add resources from inside the project:

```bash
npx @3mo.tony/unc.js generate module events --fields "name:string,startsAt:date"
npm run db:migrate
```
