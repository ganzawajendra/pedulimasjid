# PeduliMasjid frontend

The web interface of PeduliMasjid, built with Next.js 16, React 19, TypeScript and Tailwind CSS 4. It talks to the FastAPI backend through the REST API at `/api/v1`.

See the [main README](../README.md) for what the project does, how to run the backend, and the test results.

## Running locally

The backend must be running first (by default at `http://localhost:8000`).

```bash
npm ci
echo "API_URL=http://localhost:8000" > .env.local
npm run dev
```

Open `http://localhost:3000`. On Windows PowerShell 5.1, create `.env.local` in an editor instead, because `>` may write an encoding that Next.js cannot read.

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Build for production |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |

## Structure

```text
app/page.tsx       home page, with the takmir registration form
app/(public)/      campaign list and detail, donation, public audit pages
app/(auth)/        login
app/(dashboard)/   takmir dashboard: mosque, campaigns, withdrawals
components/        shared UI
lib/               API client, types, session
```
