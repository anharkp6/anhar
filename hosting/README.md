# Deploy the portfolio on Hostinger

Use a **Node.js Web App** with Node **24.x**. The repository contains both the public portfolio and its private content editor. There are no npm dependencies or database services to provision.

## Hostinger settings

| Setting | Value |
| --- | --- |
| Repository | `anharkp6/anhar` |
| Branch | `main` |
| Root directory | Repository root |
| Framework | Other / custom Node.js |
| Build command | `npm run build` |
| Entry file | `hosting/server.mjs` |
| Node.js | 24.x |

Set these environment variables in hPanel before building. Use the same values for runtime.

- `PUBLIC_SITE_URL` is the final HTTPS origin, such as `https://portfolio.example/`. The build uses it for the canonical URL, social previews, profile markup, and sitemap.
- `PORTFOLIO_DB_PATH` is an absolute, writable path outside the deployed app directory and web root. For example, create a private `portfolio-data` directory under your hosting account's home directory and use its actual absolute path followed by `/portfolio.sqlite`. The app creates its tables on first start. Keep this path across deployments.
- `ADMIN_PASSWORD_HASH` is the salted hash from the command below. Keep it in hPanel environment variables.
- `ADMIN_USERNAME` is optional and defaults to `anhar`. Hostinger supplies `PORT`.

Generate a password hash locally without putting the password in shell history:

```bash
read -r -s -p 'Portfolio admin password: ' portfolio_admin_password
printf '\n'
printf '%s' "$portfolio_admin_password" | npm run --silent password:hash
unset portfolio_admin_password
```

Use at least 20 characters. Set the entire printed value as `ADMIN_PASSWORD_HASH`. Configure HTTPS and Force HTTPS in hPanel before signing in.

## Verify the deployment

1. Open the homepage. Confirm the portrait, navigation, work gallery, and chatbot load.
2. Open `/admin` and sign in with the configured username and password. Change a field, click **Save and publish**, and reload the homepage to verify the update.
3. Submit an inquiry. Check **Export leads** and **Traffic report** in the editor.
4. Verify the final domain in Google Search Console, submit `https://YOUR-DOMAIN/sitemap.xml`, and use URL Inspection to request indexing. Once the move is complete, update your LinkedIn and GitHub website links to the final domain and point the old site's canonical at the new URL.

## Data and existing workflow

The Hostinger installation stores its editor changes, form inquiries, and opt-in analytics in its own SQLite database. The current Sites database and its existing Google Sheets and Gmail automation remain active for traffic sent to the GitHub Pages site. Back up or migrate that data and reconfigure the sync separately when moving production to Hostinger. Back up the open SQLite database using SQLite's online backup or `VACUUM INTO`. Keep generated database files and passwords out of Git.

Local development uses `npm run build` followed by `npm start`. The default local URL is http://localhost:3000/ and the default local database is `hosting/data/portfolio.sqlite`. Configure an admin password hash to test the editor.
