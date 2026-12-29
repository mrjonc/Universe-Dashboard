# Universe Dashboard

A dashboard for managing shows, a personal roster, and championships in a WWE
Universe. The interface is in English and supports keyboard navigation,
visible focus, reduced motion, and keyboard-accessible dialogs.

## Requirements

- Node.js and npm
- A Supabase project configured with the tables used by the app

Create a `.env` file in the project root:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

Never expose an administrative or `service_role` key in the front end.

## Personal championship titles

Championships created in the app belong to the signed-in account. Before using
the create/delete title actions, apply
[`supabase/migrations/20261105000000_user_owned_championships.sql`](./supabase/migrations/20261105000000_user_owned_championships.sql)
to the Supabase database (for example, in the Supabase SQL Editor). It adds
ownership and row-level security while keeping existing titles with a `NULL`
owner shared and readable.

## Development

```sh
npm install
npm run dev
```

## Verification

```sh
npm run lint
npm run build
```

Pages are loaded on demand to reduce the initial JavaScript bundle.

## Mixed show card order

To interleave matches and segments in a show card and save their order, also
apply
[`supabase/migrations/20261105010000_interleaved_show_card_order.sql`](./supabase/migrations/20261105010000_interleaved_show_card_order.sql)
after the championship migration. Existing cards without a saved mixed order
continue to display matches first, followed by segments; saving them records
their new order.

## Show completion, managers, winners, multi-show days, and championship history

Apply
[`supabase/migrations/20261229000000_universe_booking_and_reigns.sql`](./supabase/migrations/20261229000000_universe_booking_and_reigns.sql)
in Supabase to enable:

- Marking shows as completed (`shows.is_completed`) and scheduling multiple shows on the same day per user
- Saving match managers (`matches.managers`) and match winners (`matches.winner_team`, `matches.winner_ids`)
- Per-user championship reign history (`championship_reigns`) with automatic Universe 28-day calendar duration calculation and Row Level Security

## Custom user-owned events

Apply
[`supabase/migrations/20261229010000_user_owned_events.sql`](./supabase/migrations/20261229010000_user_owned_events.sql)
in Supabase so each signed-in user can create, edit, and delete their own custom
events (`events.user_id`) while default global events (`user_id IS NULL`) stay
shared and read-only.
