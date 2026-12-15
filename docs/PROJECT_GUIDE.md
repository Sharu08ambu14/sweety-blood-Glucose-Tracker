# Project guide

## What Sweety does

Sweety lets people create an account and record up to four blood glucose readings per day: morning fasting, after breakfast, after lunch, and after dinner. It supports adding, viewing, editing, and deleting readings, and summarizes readings for one day, month-to-date, and the previous calendar month.

## Architecture

```text
React browser  -- HTTP + JWT -->  Express API  -- SQL -->  PostgreSQL
    client/                         server/                 users/readings
```

The React client sends JSON requests. Express verifies the user's JWT on protected routes, validates incoming data, and runs parameterized SQL queries. The response is JSON and React refreshes the view.

## Key files

- `client/src/App.jsx`: login and registration screens, dashboard state, reading form, reading actions, and report display.
- `client/src/styles.css`: responsive layout and visual styling.
- `client/vite.config.js`: Vite development server configuration.
- `server/src/app.js`: Express routes, authentication middleware, input checks, CRUD operations, and report calculations.
- `server/src/validation.js`: glucose, date, and time-slot validation used by the API.
- `server/src/db.js`: PostgreSQL connection pool and database table/index creation.
- `server/src/index.js`: loads configuration, initializes tables, and starts the HTTP server.
- `server/src/seed.js`: creates a demo account and sample readings.
- `server/src/validation.test.js`: tests for important reading validation rules.
- `.env.example`: template for local configuration; the real `.env` must not be committed.
- `docker-compose.yml`: optional PostgreSQL, API, and frontend services for Docker.

## Main data flow

1. Registration hashes the password with bcrypt and stores the hash with the user's name and email. Login checks the submitted password against that hash.
2. Successful login returns a signed JWT. The client stores it in local storage and sends it as `Authorization: Bearer <token>`.
3. Authentication middleware verifies the JWT and attaches the account ID to the request.
4. Reading SQL filters by that account ID. Update and delete queries also require it, so a user cannot change another account's row by guessing its ID.
5. PostgreSQL enforces the allowed slot names, glucose range, and one reading per user/date/slot. With only four valid slots, the unique constraint also prevents more than four readings per day.
6. The report endpoint selects rows for the date range and calculates count, minimum, maximum, and average. The average is rounded to one decimal place.

## Technologies

- React: builds the interactive, component-based browser interface.
- Vite: runs the frontend during development and bundles it for production.
- JavaScript (ES modules): used by both the browser app and API.
- Node.js: JavaScript runtime for the server and development tools.
- Express: defines HTTP routes and middleware for the REST API.
- PostgreSQL: relational database for users/readings and integrity constraints.
- `pg`: Node PostgreSQL client; `$1`, `$2`, etc. are query parameters, not string concatenation.
- `bcryptjs`: one-way password hashing and password comparison.
- `jsonwebtoken`: signed login tokens and verification.
- `cors`: allows the local browser frontend to call the API during development.
- `dotenv`: loads local values from `.env`.
- Docker Compose (optional): starts the database, API, and production frontend together.
- Node's built-in test runner: runs the validation tests without an extra test framework.

## Reports and date assumptions

- Daily: selected date only, including its individual readings.
- Month-to-date: the first day of the selected month through the selected date.
- Previous month: the complete calendar month before the selected date's month.
- The application uses UTC as the date boundary. This keeps API comparisons consistent; a time-zone-aware patient preference would be an improvement for deployment.
