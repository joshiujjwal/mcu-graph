# GA4 activation (currently disabled)

No genuine measurement ID, GA4 stream ownership, or Admin settings have been
verified. Keep this integration disabled and its PR in draft until the owner
completes the prerequisites below. There is no fallback ID and no tracking unless
`NEXT_PUBLIC_GA4_MEASUREMENT_ID` is set at build time.

## What the integration does

- Loads only in a production build on the exact origin
  `https://mcu-graph.vercel.app`. Localhost, Vercel preview URLs, other domains,
  HTTP, and nonstandard ports cannot initialize it, even with an ID configured.
- Checks browser Do Not Track (`1` or `yes`, including legacy signals) and Global
  Privacy Control before loading and on pathname changes. A detected opt-out
  prevents initialization or disables the already-loaded GA destination.
- Manually queues one `page_view` for `/` per visit to that route, not per
  rerender, React Strict Mode effect, remount, query-string change, or hash
  change. `send_page_view: false` suppresses the initial automatic config view.
- Uses only fixed page metadata: location `https://mcu-graph.vercel.app/`, title
  `MCU Graph`, and an empty referrer. It never uses the document title, document
  referrer, URL query/hash, character search, selection, identities, or user text.
  The script request also uses `referrerPolicy="no-referrer"`.
- Treats `/` as the only reviewed route. Unknown and dynamic paths cannot
  initialize tracking; navigating to one disables the destination until a
  reviewed route is visited again. New routes need an explicit privacy review
  and matching metadata/tests before being allowlisted.
- Denies advertising consent categories and sets `allow_google_signals` and
  `allow_ad_personalization_signals` to false as code-side safeguards.

These are **not** guarantees of literal page-view-only collection or zero
personal data. Once enabled, GA4 can generate lifecycle events such as
`first_visit`, `session_start`, and `user_engagement`, store pseudonymous browser
identifiers in cookies, and process technical data such as browser/device,
language, screen information, network IP for transport/derived location, and
timestamps. Server-side settings, connected destinations, or future Google tag
changes can affect collection. The code controls its own metadata and events,
not every behavior of Google's library. DNT/GPC are browser-side signals, not a
consent platform or a substitute for legal review.

## Owner prerequisites (before setting any environment variable)

1. Verify a dedicated project-appropriate GA4 property and **web data stream**
   for `https://mcu-graph.vercel.app`, including owner access, and copy its genuine
   `G-` measurement ID from Admin > Data collection and modification > Data
   streams. Do not borrow another project's ID or create an example value.
2. In that stream, turn **Enhanced Measurement off**, including page views based
   on browser-history changes, scrolls, outbound clicks, site search, video,
   downloads, and form interactions. `send_page_view: false` alone does **not**
   stop Enhanced Measurement history-based views or its other events. Check the
   Google tag settings for additional automatic event rules, cross-domain
   measurement, connected site tags/destinations, and duplicate tags.
3. In Admin > Data collection, verify **Google Signals is off** and
   **user-provided data collection is off**, including automatic user-data
   detection. Do not enable User-ID, user properties, advertising integrations,
   extra event rules, or additional destinations. Review retention, access,
   data-sharing, and any regional collection settings with the owner. Code-side
   advertising flags do not replace these account-side safeguards.
4. Complete privacy/consent review and publish any required disclosures before
   activation. There is currently **no consent UI or consent record** in this
   project; this change adds neither and does not establish analytics consent.
   If prior opt-in is required, **leave the variable unset** until a separately
   reviewed consent gate exists. Do not treat denied advertising categories as
   denied analytics storage: enabling this integration can permit GA cookies.
   Any terms acceptance or account changes must be done by an authorized human.
5. Record the stream/settings verification and privacy decision in the PR.
   Leave it draft if any prerequisite remains unverified.

## Exact Vercel activation steps (authorized owner, after approval)

1. Open Vercel > the project serving `mcu-graph.vercel.app` > Settings >
   Environment Variables.
2. Add **`NEXT_PUBLIC_GA4_MEASUREMENT_ID`**, with the genuine verified stream ID
   as its value, scoped to **Production only**. Leave Development and Preview
   unset. This value is intentionally public, not a secret.
3. After the approved PR is merged by the owner, allow the Git-linked `main`
   build to deploy. If the variable was added after that build, use Vercel's
   Redeploy action for the production deployment with the updated environment.
   Next.js inlines `NEXT_PUBLIC_` values into the static build; changing a
   variable without a fresh build does not activate or deactivate it.
4. With authorized test consent, verify on the canonical production URL:
   one sanitized initial view, no query/hash/title/referrer leakage in actual
   collection requests, no duplicate views, and expected automatic lifecycle
   behavior. Check GA4 Realtime/DebugView as appropriate. Confirm DNT/GPC and
   preview/local builds make no tag/collection requests. Review the actual
   network payload rather than assuming Admin switches worked.
5. To disable again, remove the Production variable and rebuild/redeploy through
   the normal Vercel workflow; already-open pages may retain a loaded tag until
   reload. No environment/account changes, legal acceptance, merge, or manual
   deployment are performed by this PR.

## Offline verification

`npm test -- tests/components/GoogleAnalytics.test.tsx` uses jsdom with no
external resource loading: it inspects queued commands and inserted script
elements without downloading/executing gtag.js or sending collection requests.
`G-TESTONLY` exists only as a test fixture, never as application configuration.
The normal build, lint, and test commands also apply.

References: Google's [manual page-view guide](https://developers.google.com/analytics/devguides/collection/ga4/views)
and [configuration reference](https://developers.google.com/analytics/devguides/collection/ga4/reference/config).
