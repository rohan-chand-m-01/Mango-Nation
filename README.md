# Mango Nation

<p align="center">
  <img src="public/brand/mango-nation.webp" alt="Mango Nation" width="420">
</p>

<p align="center">
  <strong>A Nation United by Mangoes.</strong><br>
  A premium storefront for India's mango varieties, built around their origins, seasons, flavours and the people who grow them.
</p>

<p align="center">
  <a href="https://mango-nation.vercel.app"><strong>Visit the live storefront</strong></a>
</p>

The [production delivery plan](MEMORY.md) records the scope, launch criteria and current verification status.

## The orchard, online

Mango Nation brings India's much-loved mango varieties into one considered shopping experience. Explore the royal family of mangoes, compare tasting notes, choose a pack, and follow a streamlined path from discovery to checkout.

- Browse eight varieties, including Alphonso, Kesar, Banganapalli, Dasheri, Langra, Totapuri, Mallika and Himayat.
- Search and filter the catalogue by origin, price, pack, availability and taste.
- Use the preference finder to match sweetness, tang, texture and intended use.
- Review variety-specific harvest windows, ripening guidance and storage notes.
- Save a persistent shopping bag and wishlist, then check out as a guest.
- Submit seller applications, wholesale enquiries, support requests and newsletter subscriptions.
- Connect Supabase for role-protected customer, seller and administrator workflows.

The storefront uses the supplied Mango Nation identity, original editorial mango photography and a warm cream-and-forest visual system designed for phones through large desktop screens.

## Built with

- Next.js App Router and React
- TypeScript with strict checks
- Tailwind CSS and modular CSS
- Supabase PostgreSQL, Row Level Security, Auth and Storage
- Zustand for cart state
- React Hook Form and Zod for form handling and validation
- Razorpay integration with verified callbacks and webhooks
- SQLite-backed local sandbox checkout
- Playwright for browser-level checks

## Get started

Requirements: Node.js 24 and npm.

```bash
git clone --branch codex/production-delivery-plan https://github.com/rohan-chand-m-01/Mango-Nation.git
cd Mango-Nation
```

Set up the [local Git exclusions](MEMORY.md#local-git-exclusions) before installing dependencies, creating local configuration or running the app.

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The demo catalogue works without Supabase. Checkout defaults to a clearly labelled sandbox mode. No payment is collected and no order is sent to a fulfilment team.

## Configuration

For integrations, create `.env.local` with the variables you need from the table. Keep secrets out of Git and out of browser code.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public canonical site origin |
| `COMMERCE_MODE` | `sandbox` for test orders or `razorpay` for configured payments |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase browser-safe publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only trusted database and Storage access |
| `RAZORPAY_KEY_ID` | Razorpay public checkout key identifier |
| `RAZORPAY_KEY_SECRET` | Server-only Razorpay API secret |
| `RAZORPAY_WEBHOOK_SECRET` | Server-only webhook signature secret |
| `MANGO_LOCAL_SANDBOX` | Explicit local form persistence during a production build |
| `SANDBOX_DATA_DIR` | Optional directory for local sandbox SQLite data |

Local demo order data lives in `.data/commerce.sqlite`. Local public-form data lives in `.mango-data`. The local Git exclusions cover both directories. Configure Supabase before using this application as a shared production store.

## Supabase setup

Create a Supabase project, configure the environment variables, and apply migrations in order:

1. `supabase/migrations/001_catalog.sql`
2. `supabase/migrations/002_operations.sql`
3. `supabase/migrations/003_commerce.sql`
4. `supabase/migrations/004_operations_commerce.sql`
5. `supabase/migrations/20261218023630_restrict_anonymous_role_helpers.sql`
6. `supabase/migrations/20261218032830_add_variant_regular_price.sql`
7. `supabase/migrations/20261218055855_preserve_account_roles.sql`
8. `supabase/migrations/20261218060925_reconcile_razorpay_webhooks.sql`
9. `supabase/migrations/20261218062816_pin_serviceability_and_tracking.sql`
10. `supabase/migrations/20261218065207_website_analytics.sql`
11. `supabase/migrations/20261218074913_phase6_rls_isolation_hardening.sql`
12. `supabase/migrations/20261218080610_phase6_admin_mfa_enforcement.sql`

Load `supabase/seed/catalog.sql` for the demonstration catalogue. For staging email sign-in, set the Supabase Auth Site URL to `https://mango-nation-staging.vercel.app`, enable the Email provider, and configure custom SMTP. Then put `{{ .Token }}` in the Magic Link or OTP email template so the login form receives a numeric code. The staging Free-plan project uses the default link template until a custom sender is configured. Assign administrator access through a trusted database operator after the designated account verifies its email. Admin access requires a verified TOTP authenticator after email sign-in. Review and approve seller applications before publishing submitted listings. [Supabase email OTP](https://supabase.com/docs/guides/auth/auth-email-passwordless) · [Email template requirements](https://supabase.com/docs/guides/auth/auth-email-templates) · [Custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

Product images support Supabase Storage URLs. Private seller documents are validated as PDFs before upload and remain in private storage. Row Level Security scopes customer, seller and administrator data.

Accounts assigned only the `admin` role use the admin workspace. The customer account and checkout pages route those sessions to `/admin`, and the order API rejects purchases from those sessions. A trusted database operator can change roles independently of the sign-in account and order records.

In **Admin → Pack sizes**, enter the price customers pay as the selling price. For a sale, also enter the higher regular price to display it crossed out next to the selling price. All admin price fields use paise. Leave the regular price blank to show a single price.

## Payments and fulfilment

Sandbox checkout is the default. It stores local simulated receipts, includes a test decline path, and must not be presented as a real payment or real fulfilment order.

Generate the Test Mode key pair under **Account & Settings → API Keys** in the Razorpay dashboard. Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in the Vercel staging environment. Create a Test Mode webhook with a separate signing secret and set its value as `RAZORPAY_WEBHOOK_SECRET` in the same environment. [Razorpay API keys](https://razorpay.com/docs/payments/dashboard/account-settings/api-keys) · [Razorpay webhook setup](https://razorpay.com/docs/webhooks/setup-edit-payments)

Set `COMMERCE_MODE=razorpay` once staging Supabase is configured. Subscribe the HTTPS `/api/commerce/webhook` URL to `payment.captured`, `payment.failed`, `order.paid`, `refund.created`, `refund.processed`, and `refund.failed`. Keep secret values in Vercel environment settings. Test successful, failed and repeated deliveries before enabling a separate Live Mode key pair and webhook secret in production. Complete Razorpay account activation and website verification for Live Mode. [Razorpay Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps)

Initiate refunds in the Razorpay Dashboard and review their reconciled state in **Admin → Refunds**. A full processed refund cancels an order in the confirmed or packed stage. Review inventory separately before releasing returned or packed stock for sale. [Razorpay refund events](https://razorpay.com/docs/webhooks/refunds)

In **Admin → Delivery PIN codes**, enter each courier-approved destination PIN and delivery method with its minimum and maximum days from order placement. Include packing time in that window. Checkout checks the selected PIN and method, displays the window and delivery fee, and stores the window on the order. Hosted checkout blocks new orders whenever the PIN and method have no matching entry. Set shipping charges and optional express delivery under **Admin → Store settings**.

Under **Admin → Orders**, mark a confirmed order packed, then shipped with the carrier name and tracking number, then delivered. Customers can see these updates on their private order receipt or in account history. Staff enter updates manually until a courier integration is connected.

Before accepting real orders, confirm that the courier accepts fresh mangoes from the registered pickup location, load its approved coverage, and verify shipping fees and delivery windows for the packed products. Confirm harvest and inventory details with growers and publish approved merchant policies, support details and customer consent language. COD remains disabled until enabled in store settings.

## Website and checkout analytics

Open **Admin → Website and checkout analytics** and select up to 90 calendar days in India Standard Time. Traffic counts visits that choose **Allow analytics**. A visit uses a random identifier stored in the current browser tab and expires after 30 minutes without a recorded event. Product views count toward page views, and checkout starts count once per visit. The footer lets visitors change their preference.

Paid orders count distinct orders with a recorded Razorpay capture, including orders later refunded. A visit converts if a Razorpay capture attributed to that visit is recorded within the same report range. The aggregate report is admin-only. Analytics events contain no contact details, delivery addresses, full URLs or search parameters.

## Quality checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

The Phase 1 local baseline passed a clean `npm ci`, production build, strict TypeScript, ESLint and ten automated tests. Edge browser QA covered six viewport widths from 360px to 1920px, image loading, pack selection, persisted cart state, checkout validation, sandbox payment decline and a successful test receipt. See the [production verification status](MEMORY.md#current-evidence) for pending checks.

The SQL migrations and seed catalogue were applied in an isolated PostgreSQL-compatible test database. Seller data isolation, administrator restrictions and the role-helper grants were verified. See [production verification status](MEMORY.md#current-evidence) for hosted checks. Lighthouse scores have not been measured.

## Photography and type

The artwork in `public/images` is generated editorial photography for development and brand review. Replace it with approved images of the actual grower, orchard, fruit and packing before making sourcing or quality claims. Use `public/images/ART-DIRECTION.md` as the asset brief. The submitted logo lives in `public/brand/mango-nation.webp`. Self-hosted Fraunces and Manrope font assets and their licences are in `public/fonts`.

## Deploying to Vercel

The live storefront link above points to the existing demo. For the client release, link the delivery repository to the client-controlled Vercel project and complete the [release checks](MEMORY.md#delivery-sequence-and-acceptance-criteria). After verifying staging and configuring production environment variables, deploy with the Vercel CLI:

```bash
vercel deploy --prod
```

The current deployment uses sandbox checkout. Complete Supabase and Razorpay configuration and test those integrations in the Vercel environment before accepting live customer orders.

## Brand contact

**Mango Nation**

---

Built for the love of mangoes. 🌱🥭
