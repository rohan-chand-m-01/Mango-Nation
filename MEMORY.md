# Mango Nation production delivery plan

**Scope locked on 18 December 2026. Production launch is pending.** This file records the agreed scope, current evidence, open inputs, and release criteria. Update it after each milestone with the commit, environment, dated verification result, and remaining blockers. Record changes to the locked scope after the project owner agrees to them. Keep credentials, customer data, and private reports out of this public file.

## Locked scope

- Turn the existing Mango Nation storefront into a working online store. Customers can sign in, browse available products and pack sizes, add products to a cart, enter an Indian delivery address, pay in INR via Razorpay, and follow their orders through delivery. Preserve the existing guest path unless the client changes that requirement.
- Make the site available across India. Confirm shipping eligibility, fees, and an estimated delivery window for the customer's PIN code before payment. Delivery availability comes from actual carrier coverage and the client's perishability rules.
- Give authorized staff an admin dashboard for product names, photos and image order, regular and sale prices, stock, orders, and fulfilment. Show website usage and commerce performance with date filters.
- Use the existing Next.js and TypeScript app, Supabase PostgreSQL, Auth and Storage, and Razorpay Checkout. Use Vercel for staging and production and the client's `.in` domain for the public launch. Keep Git changes in [rohan-chand-m-01/Mango-Nation](https://github.com/rohan-chand-m-01/Mango-Nation).
- Interpret the peak target as 500–1,000 concurrently active users. Complete staging load tests and a defensive security review after the core features are integrated. Complete production SEO after commerce and the canonical domain are stable.

## Current evidence

The starting checkout at `93f2dfa` already has a catalog, account and admin screens, email OTP sign-in code, cart and order flows, a local SQLite sandbox, Razorpay order and webhook code, and Supabase migrations `001`–`004`. Admin workflows already cover catalog data, photos, pack prices, coupons, inventory and manual fulfilment. It also has order metrics, PIN-prefix delivery rules, a tracking timeline, a sitemap and robots rules.

The app still needs carrier-backed serviceability and tracking, catalog-level sale pricing, visitor and checkout analytics, and confirmation of hosted Auth, Storage, payment, and fulfilment behavior. The existing checkout accepts a syntactically valid PIN when its prefix list is empty. Fail closed for production checkout until coverage is configured. Review sample photos, product claims, inventory, contact details and policy content with the client before publication.

**Phase 1 local baseline verified on 18 December 2026.** Repaired the Ajv dependency entries and preserved Tailwind's bundled WASM dependencies in `package-lock.json`. The 23 direct dependency versions are unchanged. Plain `npm ci` passed on Windows with Node.js 24.11.1 and npm 11.6.2, and the npm audit printed zero vulnerabilities. A Linux x64/glibc install dry run also passed.

Typecheck, lint, all 10 automated tests and the production build passed after the clean install. The local SQL test applied migrations `001`–`004` and the seed in PGlite 0.6.3, then verified seller isolation and admin restrictions. The Edge smoke test passed at six viewport widths and verified cart persistence, checkout validation, simulated payment decline and a successful sandbox receipt. Automated CI remains pending.

**Hosted storefront restored on 18 December 2026.** Vercel built commit `6cb57ec` successfully, then returned HTTP 500 at runtime because its linked Mango-Nation Supabase project had no application tables. Applied migrations `001`–`004` in order and loaded the development catalog in the empty staging database. Anonymous reads returned eight published products and two public settings rows. RLS was active for anonymous access to orders and payments, with no policies granting anonymous access to either table. The live home, catalog, product, checkout and sitemap returned HTTP 200. The sandbox delivery and quote endpoints also returned HTTP 200. [Mango Nation staging](https://mango-nation-staging.vercel.app)

**Staging payment and access checks on 18 December 2026.** Supabase recorded one confirmed Razorpay Test Mode order with one captured payment and matching order and payment amounts. The app rejected an unsigned webhook request. At that checkpoint, all 27 application tables had RLS enabled. The anonymous database role could read eight catalog items and zero orders or payments. Hosted migration `20261218023630` removed anonymous execution of `is_admin()` and `is_seller(uuid)` while preserving signed-in access. The isolated SQL test reproduced hosted default grants and verified the migration. The broader security review remains pending.

**Staging sign-in verified on 18 December 2026.** Assigned the first staging admin role to the approved account after checking its confirmed email. Updated the Supabase Auth Site URL to `https://mango-nation-staging.vercel.app`, verified that the saved template uses the numeric `{{ .Token }}`, and corrected the Resend host to `smtp.resend.com` on port `465`. The account holder signed in with the emailed code, and Supabase recorded the login. In the authenticated browser session the dashboard showed ₹760.00 in recorded revenue and one confirmed test order. The Products view loaded eight listings and the Orders view loaded one record. This was a read-only browser check. [Hosted Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates) · [Resend SMTP settings](https://resend.com/changelog/smtp-service)

**Phase 2 staging checks on 18 December 2026.** Signed-out visits to `/account` and `/admin` displayed the email OTP sign-in form. The existing authenticated session could open both pages. From the admin dashboard, temporarily renamed a demo product and confirmed the change on its storefront page. Uploaded a demo WebP to Supabase Storage, attached it to the product, and verified the hosted photo rendered in the gallery. Restored the original name and photo; the uploaded test file is unlinked in the staging bucket.

Deployed sale-price support at commit `109e90e` with Supabase migration `20261218032830`. The Pack Sizes form rejected a regular price equal to the selling price, then displayed a temporary ₹600 sale against the ₹680 regular price on the Kesar listing. Checkout showed ₹600 plus ₹80 delivery. The signed-in Razorpay Test Mode order was captured and appeared as confirmed in account history with its item and tracking section. Supabase recorded the account link, ₹600 saved line price, and matching ₹680 order and payment totals. Restored the pack to its original single ₹680 price and retained the confirmed test order on staging. Typecheck, lint, all 10 automated tests, SQL checks and the build passed.

**Admin-only staging access verified on 18 December 2026.** Deployed `6515583` and applied Supabase migration `20261218055855` so Auth updates preserve assigned roles. Removed only the `customer` role from the approved staging administrator. The signed-in browser redirected `/account` and `/checkout` to `/admin` and showed the original confirmed ₹680 test order in Admin Orders. Supabase confirmed the account's sole role is `admin` and the original order and captured payment are still linked to it. The order API rejects new purchases from admin-only sessions before reservation, and signed-out account and guest checkout pages still load. Typecheck, lint, all 11 automated tests, the database checks and the build passed.

**Phase 3 staging payment checks on 18 December 2026.** Deployed `60cf5fc` and applied Supabase migration `20261218060925`. The Razorpay Test Mode webhook at `/api/commerce/webhook` subscribes to `payment.failed`, `payment.captured`, `order.paid`, `refund.created`, `refund.processed` and `refund.failed`. The receiver validates signatures and deduplicates provider event IDs in Supabase. It records refund status and totals for staff under Admin → Refunds.

On a new ₹760 guest staging order, Razorpay's demo bank declined the first attempt. Checkout offered a retry, Supabase left the order awaiting payment, and there was no captured payment row. The retry confirmed the same order. Razorpay showed one failed and one captured attempt, and Supabase had one payment row and three signed deliveries for the decline and capture. Issued a full normal refund using Razorpay Test Mode credentials. Razorpay returned `processed`, Supabase recorded signed `refund.created` and `refund.processed` events and marked the payment refunded, Admin → Refunds displayed the processed refund, and the customer receipt showed the order as cancelled. The prior ₹680 test order remained confirmed.

Typecheck, lint, all 11 automated tests, SQL checks and the build passed. The SQL checks covered replay, out-of-order refund events and refund amount bounds. A provider-generated `refund.failed` event and a provider-driven webhook replay were outside this staging run. Refunds are initiated in Razorpay, and a processed refund does not automatically restock inventory. The remaining checkout release checks include abandonment, timeouts, and competing reservations for the last unit.

## Delivery sequence and acceptance criteria

1. **Baseline and environments.** Make a clean install reproducible and run typecheck, lint, unit tests, SQL checks, browser smoke tests and a production build. Establish a Vercel staging environment with isolated Supabase data, email and Storage settings, test integrations and redacted logs. Track migrations in Git and verify a fresh migration plus an upgrade from `001`–`004`. Configure production separately with dedicated secrets and restrict staging access and indexing. [Supabase production checklist](https://supabase.com/docs/guides/deployment/going-into-prod)
2. **Accounts, storefront and administration.** Verify sign-in, session expiry, sign-out, saved addresses, receipts and user-scoped order history. Verify staff can edit a product name and replace or reorder its photos, set a regular and sale price, and change stock. Price and availability updates must reach product pages, cart and checkout, with historical order totals preserved. Use integer paise and server-side price validation. Validate image type, size and role on upload and record sensitive staff changes in an audit trail. Publish client-approved catalog data and assets.
3. **Checkout and payments.** Create orders on the server with atomic stock reservation and idempotent retries. Verify the provider order, amount, currency, capture state and signatures server-side. Persist and deduplicate signed Razorpay webhook events, tolerate reordered delivery, release expired reservations, and reconcile late or mismatched payments before fulfilment. Test success, failure, abandonment, replay, payment timeout, competing orders for the final unit, and authorized cancellation and refunds with recorded state. A repeated request or event must leave one order and one correct set of payment, inventory and fulfilment effects. Keep card handling in Razorpay Checkout and store only the references needed for reconciliation. [Razorpay Standard Checkout](https://github.com/razorpay/markdown-docs/blob/master/payments/payment-gateway/web-integration/standard.md) · [Razorpay webhook validation](https://github.com/razorpay/markdown-docs/blob/master/webhooks/validate-test.md)
4. **Delivery and customer communication.** Select a carrier or aggregator that accepts fresh produce and supports the client's origin PIN and delivery rules. Use serviceability, pack weight, quotes and ETA at checkout. Create a shipment only after confirmed payment, record carrier identifiers, handle retries safely, and update the customer timeline through pickup, transit, delivery and exceptions. Send confirmations and tracking updates. Verify serviceable and unsupported PINs, delayed or failed delivery, refunds where applicable, and at least one client-approved order from payment through physical delivery before public launch.
5. **Usage analytics.** Provide date-filtered page views, visits, product views, cart additions, checkout starts, paid orders and conversion. Define conversion against visits for the selected period, with paid orders based on backend payment state. Use aggregate reporting and keep names, emails, phones and addresses out of events. Confirm tracking and consent choices with the client. Verify controlled test traffic and payment counts against dashboard totals.
6. **Security and load gates.** Review authentication, admin MFA and provisioning, authorization across customer accounts and roles, Supabase RLS and Storage policies, uploads, rate limits, dependency findings, secret handling, log redaction, backups and recovery. Exercise these controls with defensive checks on staging. Release requires zero open critical or high-severity findings affecting the deployed app. Run realistic browsing, sign-in, cart, checkout and webhook traffic at 500 then 1,000 concurrent simulated users on production-like staging with a sustained peak and a ramp. Use provider stubs for bulk traffic and verify the real providers separately in test mode. Initial performance criteria are a 20-minute peak at 1,000 concurrent users, under 1% unexpected application errors, p95 under 500 ms for catalog APIs and under 2 s for app-owned checkout operations excluding external provider latency. Confirm the workload mix and latency criteria with the client before testing. Record saturation, resource use and any order, stock or payment inconsistencies, then fix and rerun any failed gate. [OWASP ASVS](https://owasp.org/projects/asvs) · [Supabase production security checklist](https://supabase.com/docs/guides/security/production-checklist)
7. **Production release and SEO.** Link the delivery repository to the client-controlled Vercel project, verify `.in` DNS and HTTPS, and choose one apex or `www` canonical with redirects. Verify live keys and callbacks and complete a controlled payment and order smoke test. After features and the canonical URL are stable, review indexable pages, unique metadata, product and offer structured data, sitemap, robots rules, redirects, image alt text and mobile performance. Verify the domain in Search Console and submit the production sitemap. Keep account, administrative, checkout and receipt pages out of search. Document rollback, monitoring, support ownership and fulfilment procedures before enabling general orders. [Vercel custom domains](https://vercel.com/docs/domains/working-with-domains/add-a-domain) · [Google ecommerce SEO](https://developers.google.com/search/docs/specialty/ecommerce)

## Inputs still open

| Input | Needed for |
| --- | --- |
| Separate Razorpay Live Mode credentials and webhook | Configure after merchant activation and website verification at launch. Store secrets in the corresponding Vercel environment. |
| Production email sender | Configure the client-controlled sender for live email OTP. Staging uses Resend SMTP. |
| Isolated production Supabase and Vercel configuration | Final launch with approved catalog data and dedicated live credentials. The linked Vercel and Supabase projects currently serve staging with demo data. |
| Carrier or aggregator account, pickup PIN, packing and dispatch limits, shipping fees, coverage and delivery windows | Accurate shipping quotes and fulfilment. Confirm supported PINs before accepting payment. |
| Approved inventory, pack sizes, regular and sale prices, photographs, tax and invoice requirements, support details and policies | Accurate listings, receipts and customer commitments. Keep COD disabled unless approved. |
| Exact `.in` domain and DNS access | Defer to the final production release and SEO phase. Use the Vercel staging URL for integration work. |
| Analytics and consent decisions | Usage reports. |

## Local Git exclusions

The tracked `.gitignore` was removed as requested. This checkout uses `.git/info/exclude` for local files. Git exclusions in that location are per checkout. For a fresh clone, put the following patterns in its `.git/info/exclude` before creating local configuration or running the app. Stage specific paths and review staged changes before pushing.

```gitignore
node_modules/
.next/
out/
.env*
!.env.example
*.tsbuildinfo
next-env.d.ts
test-results/
playwright-report/
.data/
.mango-data/
.mango-nation/
.local/
artifacts/
*.log
.vercel/
```
