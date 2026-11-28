# Security

## Reporting a vulnerability

Please report it privately: on GitHub, open this repository's **Security** tab and
choose **Report a vulnerability**. Please don't open a public issue. You'll hear back
within a week. The site says the same in `/.well-known/security.txt` (RFC 9116).

## What's in scope

This is a static site with no accounts, forms or server. The reports that matter most
are anything that runs script in a visitor's page, weakens the security headers in
`vercel.json`, or exposes the CI pipeline.

## What's been checked

Reviewed on 2026-10-24, and again in a security sweep on 2026-11-18 (fixes 2026-11-28):

- **Headers:** every page has a Content Security Policy that allows scripts, styles,
  fonts and connections from this site only, plus HSTS, `nosniff`, a strict referrer
  policy, no framing and no camera, microphone or location, and
  `Cross-Origin-Resource-Policy: same-origin`, so another site's page can't load these
  files into itself. A test reads `vercel.json` and checks each one, and that no page
  trips the policy.
- **What the policy blocks is reported** to Dress Circle's `/csp-report`, which logs one
  line per report about this site (page path, directive, the blocked host) and keeps
  nothing. The tests point reports at a local path, so they never reach the live one.
- **No HTML from data:** the one script written into a page is the theme switch, built
  from constants. MDX content is compiled at build time from this repository.
- **Nothing from elsewhere:** fonts are self-hosted, and Vercel Analytics loads from the
  site's own origin.
- **No secrets** are tracked. The site has nothing to keep secret: no keys, tokens or
  personal data.
- **CI** runs with read-only permissions, its actions are pinned by commit, its
  checkouts keep no token, values reach commands only through `env`, and CodeQL scans
  each change. A test holds the workflows to the first two.

## Dependencies

- **What ships has no known vulnerabilities.** CI runs `npm audit --omit=dev
--audit-level=high` on every change, and Dependabot proposes updates weekly.
- **A new release waits before Dependabot proposes it:** three days, a week for a major or
  an action. A hijacked release is usually pulled within days; security updates don't
  wait.
- **Development tools are patched where a fix exists.** `overrides` in `package.json`
  pins patched versions deep in the Lighthouse CI chain (`basic-ftp`, `tmp`, `uuid`),
  and `compression` under `serve`, where the tools that use them haven't caught up yet.
- **No advisory is open** (28 November 2026): `npm audit` reports nothing, development
  tools included.
