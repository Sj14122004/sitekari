# Sitekari

Plant protein bar shop. `client` is the website (Next.js), `server` is the API (Express and MongoDB), `deploy` runs both on your own server with Docker.

## Run it on your computer

Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env.local`, and fill in the values. Then, each in its own terminal:

```
cd server && npm install && npm run db:local
cd server && npm run dev
cd client && npm install && npm run dev
```

The website opens at http://localhost:3100. Tests: `cd server && npm test`.

## Publish

- Vercel: `client` and `server` are two projects. `cd server && npm run live` sends the secret keys to Vercel and publishes the API.
- Own server: fill in `deploy/.env`, then run `deploy/deploy.sh`. `deploy/deploy.sh rollback` goes back one version.
