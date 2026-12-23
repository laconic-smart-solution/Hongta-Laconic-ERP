# Hongta-Laconic-Web

React frontend for HONGTA Tracker. Behavior reference is the old client in `../client`. Styling is Tailwind + shadcn/ui.

The UI talks to the Spring API at the repo root (`/api/v1/...` on port **8088**). In `yarn dev`, Vite proxies `/api` to that server.

## Scripts

```bash
yarn install
yarn dev
yarn typecheck
yarn test
yarn build
```

## Run

1. Start the API from the repo root (`run.bat`) on `http://localhost:8088`.
2. `yarn dev` in this folder (port 5173).
3. Sign in with a real API user (JWT is stored in `sessionStorage`).
