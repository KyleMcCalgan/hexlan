# The relay for online play

Passes messages between phones that are not on the same network ([ADR-014](../docs/02-architecture/architecture-decisions/adr-014-online-play-through-a-relay.md), [playing-online](../docs/06-application-features/playing-online.md)). It knows no rules and stores no game: only which key a room code belongs to, for 60 days after the host's last visit.

It is a package of its own, so the app does not get its dependencies.

| Command, in this folder | What it does |
|---|---|
| `npm ci` | Installs it |
| `npm run check` | Starts it on this computer and tests its rules |
| `npm run dev` | Runs it on port 8787. Start the app with `VITE_RELAY_URL=ws://localhost:8787` to use it |
| `npm run deploy` | Puts it online |

## Putting it online, once

1. Make a free account at [dash.cloudflare.com](https://dash.cloudflare.com/sign-up). **Do not add a payment method**: without one nothing can ever cost money, and past the daily allowance online play stops until the next day.
2. In this folder: `npx wrangler login`, then `npm run deploy`. The first time it asks for a name for the account's `workers.dev` address. It ends with an address such as `https://hexlan-relay.NAME.workers.dev`.
3. In the GitHub repository: Settings, Secrets and variables, Actions, Variables. Add `RELAY_URL` with that address, but starting with `wss://`.
4. Run the workflow **Deploy Pages** again. "Play online" is now in the Play menu.

To switch online play off, remove `RELAY_URL` and run the workflow again. If the app moves to another web address, add that to `ALLOWED_ORIGINS` in `wrangler.jsonc`.
