# API

Scaffolded with [unc.js](https://uncjs.vercel.app).

## Run it

Copy `.env.example` to `.env` if you don't have one, and check `DATABASE_URL`. `docker compose up -d --wait db` starts a matching database, if the project has a `docker-compose.yml`. Then:

```bash
npm install
npm run db:migrate   # Prisma and Sequelize
npm run dev
```

The API is served under `/api/v1`, and its docs at [localhost:3000/docs](http://localhost:3000/docs).

## Add a resource

```bash
npx @3mo.tony/unc.js generate module events --fields "name:string,startsAt:date"
```

## Add login or tools

`npx @3mo.tony/unc.js add` asks what to add: login, Google and Apple, two-factor login, languages, Docker, ESLint and more.

## Test

`npm test` runs the tests against `TEST_DATABASE_URL`.

## Scripts

See `package.json` for the full list. `npm run dev` starts the server with reload and `npm start` runs it for production. TypeScript projects need `npm run build` first.

`commit-and-push.sh` (macOS, Linux) and `commit-and-push.bat` (Windows) format, lint, commit and push in one step:

```bash
./commit-and-push.sh "feat: add events module"
```

Project conventions are in [AGENTS.md](./AGENTS.md).
