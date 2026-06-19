# AGENTS

## Working Rules

- Keep changes minimal and focused.
- Avoid unnecessary refactors.
- Preserve the existing UI style unless a task explicitly asks for a redesign.
- Never commit `.env.local`, `node_modules`, or `dist`.
- Never store secrets in the repository.

## Current Workflow

- Verify local build before publishing.
- Keep the app usable offline with localStorage as the primary data store.
- Treat Open Library search as a read-only external integration.
