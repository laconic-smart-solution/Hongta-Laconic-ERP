# Hongta-Laconic-ERP

Monorepo: Spring Boot API at the root, React frontend in `web/`.

| Path | What |
| --- | --- |
| `pom.xml`, `src/` | Spring Boot API (Java 21, port 8088) |
| `web/` | React + Vite frontend (port 5173 in dev), see [web/README.md](web/README.md) |
| `client/` | Old client, served by the API |

## Run

1. Copy `.env.example` to `.env`, fill it in, then run `run.bat`.
2. In `web/`: `yarn install`, then `yarn dev`.

## Build

`build.bat` builds both: `target/hongta-api-0.1.0.jar` and `web/dist/`.
Tests are skipped there. `mvnw.cmd test` runs the API tests, including those that need the Oracle database.

## Contributing

1. Once per computer: `node tools/setup.mjs` turns on the Git hooks.
2. Before committing: `node tools/verify.mjs` runs the checks for what you changed.
3. Every change goes through a pull request into `develop`. Releases go from `develop` to `testing`, then to `production`.

The full rules, for people and AI agents, are in [AGENTS.md](AGENTS.md). Guide for non-developers (Thai and Chinese): [docs/AI-GUIDE.md](docs/AI-GUIDE.md).
