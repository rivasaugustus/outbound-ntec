---
name: check
description: Run lint and typecheck for the web workspace. Reports all errors before a push.
allowed-tools: [Bash]
---

# Check

Run lint and typecheck. Use before pushing to catch issues that CI will flag.

## Execution

```bash
pnpm --filter web lint:check
pnpm --filter web exec tsc --noEmit
```

Run lint before typecheck. Stop and report immediately if lint fails — typecheck output on top of lint errors is hard to read.

## Output format

```
web/
  lint    ✓ (or list errors)
  tsc     ✓ (or list errors)
```

If everything passes: `All checks passed. Safe to push.`

If anything fails: list the files and line numbers with errors, and suggest which agent to invoke (`/frontend` for component issues, `/backend` for API issues, `/security` for auth issues).
