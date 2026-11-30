# Admin browser audit

The browser audit saves forms and archives content. Earlier runs used the main local database and left test labels on the public site. Localhost alone does not provide isolation.

The audit now requires both `E2E_DATABASE_URL` and `E2E_BASE_URL`. The database must be local with a name ending in `_e2e`; the server must use a separate local HTTP port, such as 3101. Port 3100 is refused. Missing configuration stops the audit before it reads or writes the database.

Prepare a separate disposable checkout with its own migrated and seeded `drhoda_e2e` database and storage. In that checkout, set `DATABASE_URL` to that database, `SITE_URL` to `http://localhost:3101`, and start `npx next dev -p 3101`. Its `.next` files and storage must be separate from the development instance. Never point this server at the ordinary development database.

In the terminal running the tests, set `E2E_DATABASE_URL` to the same disposable database connection and `E2E_BASE_URL` to `http://localhost:3101`, then run `npm run test:e2e`. Route discovery and account setup use `E2E_DATABASE_URL` explicitly. The site on port 3100 can continue running normally.

Setup assigns the audit account a fresh password for each run. If the browser target uses a different database, sign-in fails and the editing tests do not start.

The audit leaves changes in the disposable instance for inspection. Recreate that instance before a fresh audit; do not reset the ordinary development database.
