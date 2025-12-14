# matcher Development Guidelines

Auto-generated from all feature plans. Last updated: 2025-11-13

## Active Technologies
- Node.js 18+ + `pg` (PostgreSQL client), `pg_trgm` (PostgreSQL extension for similarity) (004-product-alias-match)
- PostgreSQL (004-product-alias-match)
- Node.js (v18+ as per `GEMINI.md`) + `winston` for logging, `pg` for PostgreSQL access. (005-json-logging-supermarket)
- Node.js (LTS, inferred) + amqplib, dotenv, pg, uuid, winston (007-supermarket-alias-flow)

- (001-queue-consumer-orchestration)

## Project Structure

```text
src/
tests/
```

## Commands

# Add commands for 

## Code Style

: Follow standard conventions

## Recent Changes
- 007-supermarket-alias-flow: Added Node.js (LTS, inferred) + amqplib, dotenv, pg, uuid, winston
- 005-json-logging-supermarket: Added Node.js (v18+ as per `GEMINI.md`) + `winston` for logging, `pg` for PostgreSQL access.
- 004-product-alias-match: Added Node.js 18+ + `pg` (PostgreSQL client), `pg_trgm` (PostgreSQL extension for similarity)


<!-- MANUAL ADDITIONS START -->
<!-- MANUAL ADDITIONS END -->
