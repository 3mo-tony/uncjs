# API

Scaffolded with [unc.js](https://uncjs.vercel.app).

## Run it

Copy `.env.example` to `.env` if you don't have one, set `DATABASE_URL`, then:

```bash
npm install
npm run dev
```

The API is served under `/api/v1`.

## Add a resource

```bash
npx @3mo.tony/unc.js generate module events --fields "name:string,startsAt:date"
```

## Scripts

See `package.json` for the full list. `npm run dev` starts the server with reload and `npm start` runs it for production. TypeScript projects need `npm run build` first.

`commit-and-push.sh` (macOS, Linux) and `commit-and-push.bat` (Windows) format, lint, commit and push in one step:

```bash
./commit-and-push.sh "feat: add events module"
```

Project conventions are in [AGENTS.md](./AGENTS.md).
