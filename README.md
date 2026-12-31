# Concho Valley Disc Golf Association

Community website and club platform for the [Concho Valley Disc Golf Association](https://cvdga.com) (CVDGA) in San Angelo, Texas.

The app covers leagues, forums, a community marketplace (Buy Now, offers, and messaging), membership, treasury, and admin tools. It is open source so clubs and contributors can self-host, study, and improve it.

## Features

- **Leagues** — schedules, events, player pages, leaderboards, and UDisc scraping
- **Forums** — threads, comments, reactions, polls, and attachments
- **Community marketplace** — listings with Buy Now, offers, and buyer–seller messaging. Sellers choose their accepted payment methods, and buyers pick one; sellers send payment details privately.
- **Membership** — applications, family members, shirt sizes, and admin review
- **Treasury** — transaction categories and club finances
- **Admin tools** — announcements, club info, users and roles, kanban, scrape health
- **Accounts** — username/password auth, profiles, PDGA numbers, and email notifications

## Tech stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui
- **Backend:** Express 5, Passport.js, express-session
- **Database:** PostgreSQL with Drizzle ORM

## Quick start (local / self-hosted)

### Prerequisites

- [Node.js](https://nodejs.org/) 20 or later
- npm
- [Docker](https://docs.docker.com/get-docker/) with Compose (for local PostgreSQL), or any PostgreSQL 16 instance

### Setup

```bash
git clone https://github.com/ColeBallard/Concho-Valley-Disc-Golf-Association.git
cd Concho-Valley-Disc-Golf-Association

cp .env.example .env
# Edit .env if needed. The defaults match docker-compose.yml.

docker compose up -d
npm ci
npm run db:push
npm run dev
```

Open [http://localhost:5000](http://localhost:5000).

Production-style run:

```bash
npm run build
npm start
```

`npm run db:push` applies the Drizzle schema to `DATABASE_URL`. Uploaded files are stored in `uploads/` (gitignored).

## Environment variables

Copy `.env.example` to `.env`. The server loads `.env` automatically when the file exists.

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `DATABASE_URL` | Yes | — | PostgreSQL connection string. Local Docker default: `postgresql://cvdga:cvdga@localhost:5432/cvdga` |
| `SESSION_SECRET` | Yes | — | Secret for signing session cookies. Use a long random value in production. |
| `PORT` | No | `5000` | HTTP port. The server binds to `0.0.0.0`. |
| `NODE_ENV` | No | set by npm scripts | `development` for `npm run dev`, `production` for `npm start`. |
| `RESEND_API_KEY` | No | — | Resend API key for email when self-hosting outside Replit. |
| `EMAIL_FROM` | No | `CVDGA <noreply@cvdga.com>` | From address for outbound email. Use a sender verified in Resend when self-hosting. |

On Replit, set secrets in the workspace or deployment environment. A `.env` file is optional there.

### Email

- **On Replit:** email continues to use the Replit Resend connector (`@replit/connectors-sdk`) automatically.
- **Self-hosted:** set `RESEND_API_KEY` (and optionally `EMAIL_FROM`) to send through the [Resend](https://resend.com) API.
- **Neither configured:** the server logs a warning and skips sending instead of crashing. Password reset will report that email is not configured.

## Replit deployment

This repository stays compatible with the live Replit workspace:

- Keep `.replit`, `replit.md`, and `scripts/post-merge.sh` in place.
- Replit uses Node 20, PostgreSQL 16, `npm run dev` in development, and `npm run build` plus `node dist/index.cjs` for deploys.
- After merges on Replit, `scripts/post-merge.sh` runs `npm install` and `npm run db:push`.

Self-hosted and GitHub workflows should not remove those files.

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for the fork/branch workflow, local checks (`npm run check` and `npm run build`), and pull request notes.

## License

This project is licensed under the [MIT License](LICENSE). Copyright (c) 2026 Cole Ballard.
