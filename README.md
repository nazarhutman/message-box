# Message box

A small Ukrainian-language message form with a private inbox. The app serves
both the public form and its API, so there is no separate frontend host or CORS
configuration to maintain.

## Run locally

Requirements: Node.js 20+ and a PostgreSQL database.

1. Install dependencies with `npm install`.
2. Set `DATABASE_URL` to your PostgreSQL connection string.
3. Set `ADMIN_USERNAME` and `ADMIN_PASSWORD`. The password must be at least
   16 characters.
4. Run `npm start` and open `http://localhost:3000`.

The app creates the `messages` table on startup. Open `/admin` to sign in and
view the latest 200 submissions.

## Deploy on Render

1. Push this project to a GitHub repository.
2. In Render, create a PostgreSQL database and a Web Service connected to that
   repository. Choose the Node runtime and use `npm start` as the start command.
3. Add these environment variables to the Web Service:
   - `DATABASE_URL`: the database's **internal** connection URL from Render.
   - `ADMIN_USERNAME`: a username for the private inbox.
   - `ADMIN_PASSWORD`: a unique password with at least 16 characters.
4. Deploy. The public form is at the service URL; the private inbox is at
   `<service URL>/admin`.

Keep the inbox credentials private. Submitted names and messages are stored in
the database and are visible to anyone with those credentials. Check the
database plan's retention and backup settings before relying on it for
long-term storage.
