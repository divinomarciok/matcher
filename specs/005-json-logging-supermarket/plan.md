# Implementation Plan: JSON Logging

**Branch**: `005-json-logging-supermarket` | **Date**: 2025-11-18 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/005-json-logging-supermarket/spec.md`

## Summary

This plan outlines the implementation of structured JSON logging for supermarket processing. The primary goal is to enhance observability by logging events in a machine-readable, indented JSON format, clearly distinguishing between the creation of new supermarkets and the identification of existing ones. The technical approach involves modifying the existing `winston` logging configuration to output JSON and adding specific log statements within the `findOrCreateSupermercado` method in `src/repository.js`.

## Technical Context

**Language/Version**: Node.js (v18+ as per `GEMINI.md`)
**Primary Dependencies**: `winston` for logging, `pg` for PostgreSQL access.
**Storage**: PostgreSQL
**Testing**: `jest`
**Target Platform**: Linux server
**Project Type**: Single project
**Performance Goals**: The change should not introduce significant performance overhead to the logging process.
**Constraints**: Logs must be in indented JSON format.
**Scale/Scope**: The changes are localized to the logging and repository modules.

## Constitution Check

*This feature does not violate any constitutional principles.*

## Project Structure

### Documentation (this feature)

```text
specs/005-json-logging-supermarket/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
└── contracts/           # Phase 1 output (N/A for this feature)
```

### Source Code (repository root)
```text
src/
├── logging.js           # To be modified
└── repository.js        # To be modified
tests/
└── repository.test.js   # To be modified or created
```

**Structure Decision**: The existing single project structure is appropriate. Changes will be confined to the `src` and `tests` directories.

## Phase 0: Outline & Research

### Research Tasks

1.  **Task**: Research best practices for configuring `winston` for structured, indented JSON logging.
    - **Outcome**: Determine the correct `winston.format` combination. The likely solution is `winston.format.combine(winston.format.json({ space: 2 }))`.

### Research Findings (`research.md`)

- **Decision**: Use `winston.format.json()` with a `space` parameter for indentation.
- **Rationale**: This is the native and most efficient way to achieve the desired JSON output with `winston`. It's simple, well-documented, and avoids external dependencies.
- **Alternatives considered**:
    - Custom formatters: More complex and unnecessary.
    - Other logging libraries (Pino, Bunyan): Would require a larger refactoring effort for minimal gain, as `winston` is already in use and capable of meeting the requirements.

## Phase 1: Design & Contracts

### Data Model (`data-model.md`)

- **Entity**: Log Entry
- **Description**: Represents a single log event.
- **Attributes**:
    - `level`: (string) The log level (e.g., 'info', 'error').
    - `message`: (string) The primary log message.
    - `action`: (string, optional) The specific action performed (e.g., 'create_supermarket', 'identify_supermarket').
    - `supermercadoId`: (number, optional) The ID of the supermarket.
    - `supermercadoNome`: (string, optional) The name of the supermarket.
    - `timestamp`: (string) The event timestamp.

### API Contracts

- Not applicable for this feature, as it involves no external API changes.

### Quickstart Guide (`quickstart.md`)

1.  Run the application.
2.  Trigger the processing of a message that involves a new supermarket.
3.  Observe the console output for an indented JSON log with `action: "create_supermercado"`.
4.  Trigger the processing of a message that involves an existing supermarket.
5.  Observe the console output for an indented JSON log with `action: "identify_supermarket"`.

## Phase 2: Implementation Tasks

*(This section will be filled out by the `/speckit.tasks` command)*