## Summary

<!-- What changes and why. Link the related issue, if any. Add screenshots for UI changes (light and dark). -->

## Tests

<!-- How this was tested: new or updated specs, manual checks, docker compose smoke test. -->

- [ ] `bun run format:check`, `bun run lint`, `bun run test` and `bun run build` pass
- [ ] `bun run check:guards` and `bun run check:generated` pass

## Checklist

### Secrets

- [ ] No secret, token, password, real environment value or personal data in the diff
- [ ] No `.env` file committed; a new environment variable is added to every `.env.example` with a placeholder
      (`change-me` for a secret)

### i18n

- [ ] No hardcoded user-facing string: every text goes through Transloco
- [ ] `en.json` and `fr.json` have the same keys, and both translations are written

### Theme

- [ ] Theme tokens only: no hex, rgb or oklch literal and no raw Tailwind palette color in components
- [ ] Checked in light and dark mode

### API

- [ ] API changes: `bun run generate:openapi` was run and the `packages/api-client` diff is committed
- [ ] Migrations: a new migration was added (an applied migration is never edited once released)
