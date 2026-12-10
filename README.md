# Veyra Arena

Veyra Arena is a private, turn-based card game for two friends. Choose three creatures, create a duel, and copy its invite link. Each player signs up with a name, email, and password. Players need separate accounts.

Ember beats Grove, Grove beats Tide, and Tide beats Ember. Advantage deals 50% more damage and resistance reduces damage by 25%. Each card can use its special ability once. Switching to a reserve takes a turn. When a card is knocked out, the next living reserve enters automatically. The player who knocks out all three opposing cards wins.

## Run locally

Install Node.js 22.12 or newer. From the repository root:

```sh
npm ci
npm run dev
```

Open the local address Wrangler prints. Use a second browser profile or a private window for the second player. Both players must use the same hostname and port. A localhost invite works on the development computer.

## Host on Cloudflare

The same Worker serves the site and game API. Cloudflare D1 stores accounts and matches. The Workers and D1 free plans have daily usage limits. See [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) and [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/).

1. Create a free Cloudflare account. From the repository root, run:

   ```sh
   npm ci
   npx wrangler login
   npx wrangler d1 create veyra-arena
   ```

2. Copy the database ID returned by Wrangler into the existing `DB` binding in [wrangler.jsonc](wrangler.jsonc), replacing the all-zero database ID.
3. Run `npm run deploy`. Wrangler builds the site, applies the database migration, and prints the public `workers.dev` URL.
4. Open the public URL, create a duel, and share the invite from inside the game.

Run `npm run deploy` again after changing the game. The database ID is a resource identifier. Wrangler manages the Cloudflare login on your computer.

Signup creates an account immediately. Email verification and password resets are unavailable.
