# Driven MVP Implementation Notes

This repo implements the production MVP plan from the design bundle at `/Users/cire/Documents/DrivenDispatch/driven`.

## App Surfaces

- `apps/web`: Next.js dispatcher console with rides, create-trip drawer, driver assignment, ride detail, overrides, audit, chat, directories, notification inbox, and toasts.
- `apps/mobile`: Expo driver app with briefing, incoming assignment, in-trip status progression, chat, off-duty, and offline queue primitives.
- `packages/shared`: Tested lifecycle rules, validation schemas, conflict detection, RLS-style helper predicates, and realtime channel names.
- `packages/ui`: Driven design tokens adapted from `driven-tokens.jsx`.
- `packages/db`: Supabase migration and generated-type placeholder.
- `supabase/functions`: Edge Function scaffolds for transition, override, assignment notification, and post-trip finalization.

## Local Commands

```bash
npm install
npm run test:shared
npm run typecheck --workspace @driven/shared
npm run dev:web
npm run dev:mobile
```

## Supabase Setup

```bash
supabase start
supabase db push
supabase functions serve
```

Required environment values live in `.env.example`. Public clients must only use publishable/anon keys. Service role keys belong only in Supabase functions or secure server contexts.

## Launch Checklist

- Verify RLS as dispatcher and driver with role impersonation.
- Verify every state transition writes `trip_events`.
- Test Expo push on a real iOS and Android device.
- Test SMS fallback with Twilio real numbers before production.
- Put Sentry DSNs and PostHog keys into deployment environments.
- Run a 10-minute offline driver trip test and confirm queued status/message sync.
- Confirm dispatcher override reason is required and visible in audit.
- Confirm driver decline returns trip to `pending_assign` and creates a loud dispatcher notification.
