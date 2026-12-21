# Contributing

Thanks for helping improve the Concho Valley Disc Golf Association community platform.

## Workflow

1. Fork the repository and clone your fork.
2. Create a branch from `main`:
   ```bash
   git checkout -b your-feature-name
   ```
3. Make your changes, then verify locally (see below).
4. Push the branch to your fork and open a pull request against `main`.

Please keep pull requests focused. Describe what changed and how you tested it.

## Run locally

See the [README](README.md) quick-start for full setup. In short:

```bash
cp .env.example .env
docker compose up -d
npm ci
npm run db:push
npm run dev
```

The app listens on [http://localhost:5000](http://localhost:5000) by default.

## Checks before opening a PR

```bash
npm run check
npm run build
```

`npm run check` runs the TypeScript compiler. `npm run build` builds the client and server bundles.

## Replit compatibility

This repository stays synced with the live Replit workspace. Do not remove or break `.replit`, `replit.md`, or `scripts/post-merge.sh`. Keep changes compatible with Replit's Node 20 + PostgreSQL environment.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
