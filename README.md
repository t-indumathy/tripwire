# tripwire

Local Node.js experiment for detecting agent-like interaction through UI honeytokens.

This demo uses only the strongest reliable signals: session-bound canary values and use of a server-side decoy endpoint. It does not attempt sub-human temporal bait or hide actionable controls from assistive technology.

## Run

Requires Node.js 18 or newer.

```sh
npm start
```

Open `http://localhost:3000`.

## Test

```sh
npm test
```

No npm dependencies are required; the server and tests use Node.js built-ins.

## Agent traversal simulations

Start the demo server in one terminal:

```sh
npm start
```

Then run the three agent harnesses:

```sh
npm run test:agents
```

The harnesses use Playwright Chromium:

- `agents/dom-playwright.js`: real Playwright DOM/navigation traversal.
- `agents/screenshot-cua.js`: screenshot-loop CUA simulation; it captures frames and uses known UI element/coordinate actions. It does not include an external vision model.
- `agents/live-video.js`: CDP screencast simulation; it receives frames and uses known UI element actions. It does not include a streaming vision model.

Install a Chromium build once if needed:

```sh
npx playwright install chromium
```

Captured screenshots and frames are written to `artifacts/` and should be treated as sensitive test artifacts.

## Demo surfaces

- DOM and canvas canaries with an accessible equivalent
- Replay submission through the application event API
- Signed, session-bound, 5-minute canary epochs
- A synthetic trap endpoint that never exposes real data
- In-memory event and replay detection

The implementation is intentionally local and ephemeral. Add an external signing-key/store/SIEM integration before production use. The server should not be exposed without access controls and a privacy/accessibility review.
