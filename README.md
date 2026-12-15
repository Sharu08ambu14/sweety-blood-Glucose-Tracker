# Sweety — Blood Glucose Tracker

A small full stack glucose journal built with React, Express, and PostgreSQL. It supports private user accounts, up to four daily time slots, reading management, and daily, month-to-date, and previous-month summaries.

## Technology stack

- Frontend: React and Vite
- API: Node.js and Express
- Database: PostgreSQL via `pg`
- Security: bcryptjs password hashes and JWT bearer tokens
- Optional local environment: Docker Compose

## Requirements

- Node.js 20 or newer and npm
- PostgreSQL 14 or newer

## Setup

1. Create a PostgreSQL database, for example `sweety` (`createdb sweety` if the PostgreSQL tools are on your path).
2. Copy `.env.example` to `.env` and set `DATABASE_URL` and a long random `JWT_SECRET`.
3. Install dependencies from the repository root:

   ```sh
   npm install
   npm install --prefix server
   npm install --prefix client
   ```

4. Start the API and frontend together:

   ```sh
   npm run dev
   ```

   The API runs at `http://localhost:4000`; Vite serves the frontend at `http://localhost:5173`. The API creates the database tables on startup.

### Run from VS Code on Windows

1. Install Node.js 20+ and PostgreSQL, then open this folder in VS Code with **File > Open Folder**.
2. In pgAdmin, create a database named `sweety`. Copy `.env.example` to `.env` in the VS Code Explorer, then set `DATABASE_URL` to match your PostgreSQL username/password and set a private `JWT_SECRET`. Keep `.env` local; it is ignored by Git.
3. Open **Terminal > New Terminal**. In the project root, install packages:

   ```powershell
   npm install
   npm install --prefix server
   npm install --prefix client
   ```

4. Start both services in that terminal:

   ```powershell
   npm run dev
   ```

5. Open a second VS Code terminal (**Terminal > New Terminal**) and create the demo account/readings:

   ```powershell
   npm run seed --prefix server
   ```

6. Open `http://localhost:5173` in your browser and sign in with `demo@sweety.local` / `Demo1234!`.

To stop the services, focus the terminal running `npm run dev` and press `Ctrl+C`. If you use Docker Desktop instead, follow the Docker setup below and open `http://localhost:8080`.

On this computer, the local PostgreSQL binaries are already set up under the Windows user profile. Start them before the app with `npm run db:start`; stop them later with `npm run db:stop`. On a different computer, install PostgreSQL normally and use the database service instead of these machine-specific helper commands.

### One-command Docker setup

If Docker Desktop is installed and running, copy `.env.example` to `.env`, set a private `JWT_SECRET`, then run:

```sh
docker compose up --build
```

Open `http://localhost:8080`. PostgreSQL data persists in a Docker volume. To create the sample account, run `docker compose exec api npm run seed` in another terminal. Stop the app with `Ctrl+C`; `docker compose down` stops and removes the containers while keeping the database volume. `docker compose down -v` also deletes the database data.

## Demo account

Run `npm run seed --prefix server` to create a demo account and four readings for today. The default credentials are `demo@sweety.local` / `Demo1234!`; override them with `DEMO_EMAIL` and `DEMO_PASSWORD` in `.env`. Change the demo password before using this outside local development.

## Tests and build

Run `npm test` for the reading validation tests and `npm run build --prefix client` to create a production frontend build. The tests focus on required values, accepted ranges, future dates, and valid slots.

## Troubleshooting PostgreSQL

If the API shows `ECONNREFUSED` for `localhost:5432`, PostgreSQL is not accepting connections. Start the PostgreSQL Windows service from the Services app (`services.msc`). If there is no PostgreSQL service, install the PostgreSQL Windows installer, which includes the database server and pgAdmin: [PostgreSQL for Windows](https://www.postgresql.org/download/windows/).

In pgAdmin, create a database named `sweety`. Check that `DATABASE_URL` in the root `.env` uses the password you chose during installation, for example `postgresql://postgres:YOUR_PASSWORD@localhost:5432/sweety`. Save `.env`, stop `npm run dev` with `Ctrl+C`, and start it again. The API creates its tables automatically.

## API overview

- `POST /api/auth/register` and `POST /api/auth/login`
- `GET /api/readings`, `POST /api/readings`, `PUT /api/readings/:id`, `DELETE /api/readings/:id`
- `GET /api/reports?date=YYYY-MM-DD`
- `GET /api/health`

Reading endpoints require `Authorization: Bearer <token>`. Every reading query is scoped to the authenticated user.

## How the project works

The React client in `client/src/App.jsx` sends JSON requests to Express. Login returns a signed JWT that the client sends with protected requests. Express verifies it and scopes reading queries to the token's user ID. PostgreSQL stores users and readings and enforces unique slots per user and date. See [docs/PROJECT_GUIDE.md](docs/PROJECT_GUIDE.md) for the architecture and key files.

## Notes

- Each slot can have one reading per day, with at most four readings total. Dates use the server's current UTC date boundary.
- The previous-month report is the complete calendar month immediately before the selected date's month. Month-to-date includes the selected date.
- The date input is initialized to the current date, and the API rejects future dates. The daily report includes the individual readings; the other reports show aggregate values.
- With more time: add database migrations, stronger integration and browser tests, refreshable sessions, rate limiting, deployment configuration, and accessible chart-based trends.
- Capture screenshots or a short recording after running the app and include them with your repository submission.
