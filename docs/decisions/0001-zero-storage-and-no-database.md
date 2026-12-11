# 0001. Zero storage and no database

Status: accepted and built. The app has no database, session or cookie middleware. Tests: `the_game_page_sets_no_cookie` in
`tests/game.rs`; in a browser, `a full session leaves no cookie and no stored data, and replay returns to the picker`
in `e2e/game.spec.ts` and `never leaves the browser: not in the address, a request, a cookie or storage` (the typed
name) in `e2e/endings.spec.ts`.

## Context

The cookie-consent boss ends on a true line: the banner sets zero cookies. It claims nothing for the site as a whole,
since the hosting edge may set a bot-check cookie the app does not control. A visitor may type their ex's name, and that
name is nobody's business. The only shared state the product needs is a few counters.

## Decision

- No database, no sessions, no CSRF token, no cookie middleware and no accounts.
- The page writes nothing to cookies, localStorage, sessionStorage or IndexedDB.
- Game state lives in the address (`/m/{seedKey}`) and in memory. A typed name stays in the browser.
- State shared between visitors lives in the cache only: memory locally, Valkey in production.

## Consequences

- Nothing needs a database to build, test or run, and CI has no service containers.
- There are no leaderboards, saved progress or logins (spec section 17). A feature that needs identity is out of scope.
- A result is a link, so it is shareable and cannot be lost.
- The claim is tested rather than promised: a Rust feature test asserts `GET /` has no `Set-Cookie` header, and the browser tests
  record every `Set-Cookie` header of a whole session and assert that cookies and all three storage APIs stay empty.
- Shared counters are estimates, because the cache is the only place they live (see 0004).
