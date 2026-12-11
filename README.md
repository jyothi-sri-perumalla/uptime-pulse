# Uptime Pulse

A small full-stack website monitor. You add a web address, the server checks it on a schedule, and the dashboard shows whether it is up, how fast it responds, and its history.

Built with the MERN stack (MongoDB, Express, React, Node.js) as a take-home assessment for Frigga Cloud Labs.

## The problem it solves

Small teams and students often find out their site is down only when a user complains. Uptime Pulse watches a list of websites, records every check, and shows current status, uptime percentage and response time at a glance.

## Features

- Register and log in (passwords hashed with bcrypt, sessions use JWT).
- Add monitors with a name, a URL and a check interval (every 1, 5, 10, 30 or 60 minutes). Up to 10 monitors per user by default.
- A background scheduler checks every due monitor. A 2xx or 3xx response counts as up; anything else, a timeout or a network error counts as down.
- Dashboard with a plain-language summary ("Everything is up."), status badges, pause/resume and delete. It refreshes itself every 15 seconds.
- Monitor detail page: a strip of the last 50 checks, uptime and average response time for 1 hour, 24 hours or 7 days, a response-time chart, and a history table.
- "Check now" button for an immediate check.
- Check history is deleted automatically after 30 days (MongoDB TTL index).
- Validation and clear error messages on both the API and the forms.

## Technologies

| Layer | Tools |
| --- | --- |
| Database | MongoDB (Atlas), Mongoose |
| Backend | Node.js, Express 5, zod (validation), jsonwebtoken, bcryptjs, helmet, cors, express-rate-limit |
| Frontend | React 18, React Router 6, Recharts, Vite 5 |
| Testing | Jest, Supertest, mongodb-memory-server |

## Architecture

```mermaid
flowchart LR
  A["React app (Vite)"] -- "JSON over /api, JWT in header" --> B["Express API"]
  B --> D[("MongoDB")]
  S["Scheduler (every 10 s)"] --> C["Checker"]
  C --> W["Monitored websites"]
  C --> D
  S --> D
```

```
uptime-pulse/
  server/
    src/
      app.js              Express app: security middleware, routes, error handler
      server.js           Starts the database connection, the API and the scheduler
      config/             Database connection
      models/             User, Monitor, Check (Mongoose schemas and indexes)
      routes/             URL paths, wired to controllers and middleware
      controllers/        Request handling for auth and monitors
      middleware/         JWT auth, zod validation, central error handler
      services/           checker.js (one check) and scheduler.js (what is due)
      utils/              zod schemas, AppError, urlGuard (SSRF protection)
    tests/                Jest + Supertest suites
  client/
    src/
      api/client.js       The only file that talks to the API
      context/            Auth state (user, login, logout)
      pages/              AuthPage, Dashboard, MonitorDetail
      components/         Layout, badge, form, heartbeat strip, chart
```

Request flow, using "add a monitor" as an example: the form calls `api.createMonitor`, which sends `POST /api/monitors` with the token. The route runs `requireAuth`, then `validate(createMonitorSchema)`, then the controller. The controller checks the per-user limit, runs the URL through `assertPublicUrl`, saves the monitor, and the scheduler picks it up on its next tick.

### API

| Method and path | Purpose |
| --- | --- |
| `POST /api/auth/register`, `POST /api/auth/login` | Create an account, log in |
| `GET /api/auth/me` | Current user |
| `GET /api/monitors`, `POST /api/monitors` | List and create monitors |
| `GET/PATCH/DELETE /api/monitors/:id` | Read, update (name, interval, pause) or delete a monitor |
| `GET /api/monitors/:id/checks?limit=50` | Recent checks, newest first |
| `GET /api/monitors/:id/stats?hours=24` | Uptime percentage, average response time, check count |
| `POST /api/monitors/:id/check` | Run a check right now |
| `GET /api/health` | Server health |

### Security decisions

- **SSRF protection.** The server fetches URLs that users supply, so `urlGuard.js` only allows http(s), rejects embedded credentials, resolves the hostname and refuses private, loopback and link-local addresses (including the cloud metadata address). The check runs again before every ping, and redirects are not followed.
- Every monitor query is filtered by the logged-in user, so one user cannot read or change another's data (the API answers 404).
- Login gives the same message for a wrong password and an unknown email.
- Rate limits on login/register and on the API in general, a 10 kB body limit, and `helmet` headers.
- Server errors return a generic message; details stay in the server log.

## Setup

Requirements: Node.js 18 or newer, and a MongoDB database (a free MongoDB Atlas M0 cluster works; remember to allow your IP address under Network Access).

```bash
git clone https://github.com/YOUR_USERNAME/uptime-pulse.git
cd uptime-pulse

# Backend
cd server
npm install
cp .env.example .env      # on Windows PowerShell: cp works too; in Command Prompt use: copy
```

Edit `server/.env`:

| Variable | Meaning |
| --- | --- |
| `MONGODB_URI` | Your MongoDB connection string, ending in a database name such as `/uptime-pulse` |
| `MONGODB_URI_TEST` | Optional. A separate database whose name contains "test", used only by the tests |
| `JWT_SECRET` | A long random string: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `CLIENT_ORIGIN` | Address of the React app, default `http://localhost:5173` |
| `CHECK_TIMEOUT_MS`, `MAX_MONITORS_PER_USER` | Check timeout (default 10000) and the per-user monitor limit (default 10) |
| `ALLOW_PRIVATE_URLS` | `true` only for local testing against localhost; keep `false` otherwise |

```bash
# Frontend (in a second terminal)
cd client
npm install
```

## Run

```bash
# Terminal 1
cd server
npm run dev        # API on http://localhost:5000

# Terminal 2
cd client
npm run dev        # App on http://localhost:5173
```

Open http://localhost:5173, create an account, and add a website. The first check runs within about 10 seconds.

## Tests

```bash
cd server
npm test
```

56 tests in 4 suites cover the URL guard, authentication, monitor CRUD, ownership rules, stats calculation, the checker (up, 500, redirect, timeout, blocked address) and the scheduler's "which monitors are due" logic. The checker tests run against a small local web server, so they do not depend on the internet.

If `MONGODB_URI_TEST` is set, the tests use that database (the helper refuses to run unless the database name contains "test", because it clears collections between tests). Otherwise they start a temporary in-memory MongoDB.

Manual checks I also ran with Thunder Client: register and login, creating a monitor, reading checks and stats, a private URL rejected (400), a duplicate monitor (409), a missing token (401) and a too-short password (400).

## Screenshots

<!-- TODO: add your own screenshots to docs/screenshots/ and keep or rename these lines. Hide any tokens or passwords. -->

| | |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Monitor detail](docs/screenshots/detail.png) |
| ![Validation errors](docs/screenshots/errors.png) | ![Passing tests](docs/screenshots/tests.png) |

Demo video: <!-- TODO: paste your video link here -->

## AI development experience

### Code0

<!-- TODO: Fill this in yourself, only with what you really did. Keep each entry to the real steps: what you asked, what Code0 produced, what you checked on your own, and the result. Delete the example row. 3 to 5 entries are required. -->

| # | Task | What I asked Code0 | What Code0 gave me | What I verified myself | Outcome |
| --- | --- | --- | --- | --- | --- |
| 1 | _example: understand the request flow_ | _"Explain what happens from POST /api/monitors to the database"_ | _its explanation_ | _added console.log in the controller and watched the order in the terminal_ | _what I learned or changed_ |
| 2 | | | | | |
| 3 | | | | | |

Short reflection (2-4 sentences, in your own words): where Code0 helped most, where it was wrong or unhelpful, and what you would do differently.

### Other AI assistance

<!-- TODO: Keep this section and make it accurate. The project structure and first versions of the code were produced with the help of Claude (Anthropic's AI assistant) in a chat. Say so plainly, and describe what you did yourself: ran and debugged everything, wrote or changed the parts you list, tested it, and can explain every file. -->

## Known limitations

- The scheduler runs inside the API process, so it assumes one server instance. Running several would duplicate checks. A job queue or a lock would fix this.
- The scheduler wakes every 10 seconds, so checks can be up to about 10 seconds late.
- A very small window exists between the DNS safety check and the actual request in which a hostname's DNS answer could change (DNS rebinding).
- The login token is kept in `localStorage`, which is exposed if the site ever has an XSS bug. HTTP-only cookies would be safer.
- The dashboard refreshes by polling every 15 seconds, not with live updates.
- Only the HTTP status is checked, not the page content. There are no email or SMS alerts, no password reset, and no pagination for large monitor lists.
- The Vite proxy only works in development. A deployed version needs `VITE_API_URL` on the client and `CLIENT_ORIGIN` on the server.

## Possible next steps

Alerts when a site goes down, a public status page, content checks, pagination, and a server-side summary endpoint so the dashboard does not need one request per detail view.
