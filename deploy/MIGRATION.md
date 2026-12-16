# talentio.cloud: deploy, backup, move to a new server

## What lives where (server `103.177.248.216`)

| What | Where |
| --- | --- |
| Everything the app owns | `/opt/talentio/` |
| Compose file, env, scripts | `compose.yaml`, `.env` (mode 600), `backup.sh` |
| Source used for the build | `/opt/talentio/src/` (sent by `deploy/deploy.sh`) |
| Database (SQLite) | `/opt/talentio/data/app.db` |
| Daily backups, kept 14 days | `/opt/talentio/data/backups/` (ops cron 03:30 runs `sudo -n /opt/talentio/backup.sh`, log in `backup.log`) |
| Applicant CVs and cover letters | `/opt/talentio/uploads/` |
| TLS and proxy | Host Caddy, `/etc/caddy/talentio.caddy`, imported from `/etc/caddy/Caddyfile` |
| Port | `127.0.0.1:8096` (loopback only, Caddy proxies to it) |

No named Docker volumes and nothing outside this folder except the Caddy snippet,
so the whole state is plain files.

## Deploy a change

    deploy/deploy.sh            # from the repo on your laptop

It copies the source, rebuilds the image on the server and restarts the container.
Migrations run when the container starts. Check: `curl -sI https://talentio.cloud/login`.

## Settings you still have to supply

Edit `/opt/talentio/.env` on the server, then `cd /opt/talentio && docker compose up -d`.

- `RESEND_API_KEY` and a verified sender domain for `EMAIL_FROM`. Without a key no mail is sent.
- `AI_PROVIDER` and its key (`OPENAI_API_KEY` or `OPENROUTER_API_KEY`). It starts on `mock`.
- `SUPPORT_EMAIL`, `PRIVACY_CONTACT_EMAIL`.
- The admin login is `admin@talentio.cloud`; its password is `SEED_ADMIN_PASSWORD` in `.env`.
  `SEED_ON_START` must stay `false` after the first start.

## Restore a backup

    cd /opt/talentio && docker compose stop app
    cp data/backups/app-<stamp>.db data/app.db && sudo chown 1001:1001 data/app.db
    docker compose up -d

## Move to a new server

1. On the new server: install Docker and Caddy, create a user with Docker access.
2. Lower the DNS TTL for `talentio.cloud` and `www` a day ahead.
3. Stop writes on the old server: `docker compose stop app`.
4. Copy the folder, keeping owners (uid 1001 owns `data/` and `uploads/`):

       sudo rsync -aHAX --numeric-ids /opt/talentio/ newserver:/opt/talentio/

5. Copy the Caddy snippet and add `import /etc/caddy/talentio.caddy` to the Caddyfile:

       scp /etc/caddy/talentio.caddy newserver:/etc/caddy/

6. On the new server: `cd /opt/talentio && docker compose up -d --build`
   (the image is rebuilt from `src/`, so no registry is needed).
7. Point DNS at the new IP. Caddy fetches the certificate by itself.
   Check the site with `curl --resolve talentio.cloud:443:<new-ip> https://talentio.cloud/login`
   before switching DNS.
8. Keep the old server stopped for a week, then remove `/opt/talentio` and the Caddy snippet.

If the new server has a different port plan, change `127.0.0.1:8096` in `compose.yaml`
and in `talentio.caddy` together.
