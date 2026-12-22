# AKB Shawarma Spot

See the [GA4 setup and privacy notes](docs/analytics.md) for consent, Netlify configuration, reporting and server-side order events.

See [Customer experience upgrade](docs/customer-experience.md) for storefront configuration and deployment verification.

A Vue 3 storefront and restaurant dashboard in one static Vite application. Pinia and Vue Router handle state and navigation. Supabase provides PostgreSQL, Auth, Storage and Realtime. The browser talks directly to Supabase through its JavaScript SDK. Netlify serves the built files.

Customers can browse the menu, combine dishes and combos, choose pickup or delivery and submit a single WhatsApp order. No customer account or payment gateway is required. Staff use **/admin/login** to manage the restaurant, match each pending order to an incoming WhatsApp message and confirm it.

## 1. Set up a new Supabase project

For an existing AKB database installed before time ranges, apply only [the time range migration](supabase/migrations/20261219000000_time_ranges.sql). Scheduled orders keep their original start and end times. Existing orders with only a start time keep that time.

1. Create an empty project. In its SQL editor run [supabase/setup.sql](supabase/setup.sql) **once** as the project owner. For a migration-managed project, use the [migration](supabase/migrations/20261218000000_akb.sql) with the Supabase CLI instead. These are identical installation paths. Running both would try to create the same objects twice.
2. Verify that the public schema is available through the Data API. The seed creates seven dishes, ten combos with their recipes, five categories, weekly hours, booking rules, restaurant settings and a disabled free-fries offer. There are no sample orders or admin credentials.
3. Check that the `supabase_realtime` publication includes `public.orders` and `public.catalog_version`. The installation adds them when the publication exists. If missing, enable replication for both tables. Menu changes publish a revision number so that even archived products disappear from open storefronts.
4. Check Storage for the public `menu-images` bucket. Only administrators can upload, change or remove images. JPG, PNG, AVIF and WebP uploads are limited to 5 MiB. The bucket is for public marketing assets only.
5. Under Authentication, enable email/password sign-in and **disable public sign-ups**. Create a confirmed staff user using the Supabase dashboard. Copy the user's UUID and replace the placeholder below in the SQL editor.

```sql
insert into public.admin_profiles (id)
values ('REPLACE_WITH_AUTH_USER_UUID'::uuid);
```

Only provision trusted staff. To remove access, set that profile's `active` to false. Authenticated users without an active administrator profile have no access to orders or management writes. Row Level Security and column grants enforce this even outside the Vue app. Public clients can only read published menu information, settings and availability, and submit orders through the checkout function.

### Password recovery

Set the Auth **Site URL** to the production HTTPS origin. Add the exact production login URL and the local URLs you use to the redirect allowlist. For the existing Netlify site and local Vite, these are

- `https://akb-shawarma-spot.netlify.app/admin/login`
- `http://127.0.0.1:5173/admin/login`
- `http://127.0.0.1:4173/admin/login`

Add the exact login URL of a trusted preview, such as `https://develop--akb-shawarma-spot.netlify.app/admin/login`, when using it for testing. The default Supabase password reset email works without editing its template. Configure custom SMTP for delivery to staff outside your Supabase team. With custom SMTP you can optionally use this link in the **Reset Password** email template.

```html
<a href="{{ .RedirectTo }}#recovery={{ .TokenHash }}">Choose a new password</a>
```

The login page removes the URL fragment, verifies the recovery session or one-time token with Supabase and checks the admin role before showing the new password form. The Auth session survives page refreshes in the same tab. Log out on shared devices.

## 2. Run locally

Use Node.js 24 and npm. From the repository root run

```sh
npm ci
```

Copy [.env.example](.env.example) to `.env.local` and fill in the project URL and public publishable or legacy anon key from your Supabase project.

```dotenv
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

Vite embeds these values in the frontend at build time. **Never put a service-role key, secret API key, database password or staff password in Vite variables or Git.** With missing configuration the application displays a setup screen. Restart Vite after changing the environment.

```sh
npm run dev -- --host 127.0.0.1
```

Open [the storefront](http://127.0.0.1:5173) and [the admin login](http://127.0.0.1:5173/admin/login). Use HTTPS outside localhost for secure browser APIs.

## 3. Review the restaurant before launch

- **Website Settings** controls branding, contact links, currency, delivery charges, minimum spend and fulfillment methods. The initial call and WhatsApp number is +91 7530073703. Upload the owner's two posters and logo here. Until then the gallery renders the live menu using the existing [artwork](docs/images.md).
- **Business Hours** starts with editable **example hours of 6 PM to 3 AM daily**. Confirm the real schedule before launch. Closing at or before opening rolls into the next morning. A special date replaces the weekly shift and interrupts an incoming overnight shift at midnight. Times are in Asia/Kolkata.
- **Booking Management** controls immediate service, advance booking, date limits, delivery and pickup dates, and specific times or intervals. The initial horizon is seven days and can extend to 60. Closed and temporarily unavailable modes block checkout. Open mode allows immediate service while future slots still follow the schedule.
- **Products, Categories and Combos** control prices, sale prices, availability, images and visibility. An unavailable ingredient makes its combo unavailable. A savings badge appears only when buying the combo costs less than the individual items at their current prices.
- **Offers & Promotions** requires valid dates before enabling an offer. The best eligible monetary discount applies after item sale prices. Minimum spend uses the amount after item sales, and free delivery uses the amount after all discounts. Limited monetary discounts reserve a use on submission and release it on cancellation. A qualifying gift is allocated only when staff confirm the order while the offer is active and stock remains. The optional first-ten French fries promotion starts disabled.
- **All Orders** receives submissions in real time. Match the order number, details and amount against the database before confirming a WhatsApp message. Update fulfillment and payment separately. Archiving retains history. Dashboard revenue includes completed orders in the current currency, grouped by creation date in India.
- **Backup & Export** provides catalog JSON and order CSV. Treat receipts, downloads and CSV exports as private customer information. Keep database and Storage backups separately.

## 4. Deploy to Netlify

1. Connect [badhusha-dev/AKB](https://github.com/badhusha-dev/AKB) with the repository root as the base directory. Keep `main` as the production branch. Enable a branch deploy for `develop` if a preview is needed. Point test deployments at a separate Supabase project.
2. Set both public Vite variables in the appropriate Netlify build context. [netlify.toml](netlify.toml) runs `npm test && npm run build` on Node 24, publishes `dist` and rewrites history-mode routes to `/index.html`.
3. Deploy after configuring the environment. Rebuild when Vite variables change. Catalog, prices, phone numbers, schedules and offers are database-driven and update without a rebuild.
4. Refresh `/menu`, `/checkout`, `/admin/login` and a protected admin route directly. Check password recovery, an image upload and a live change in a separate customer browser. Verify a test order on Android, iOS and desktop with the intended WhatsApp recipient before opening to customers.

## How checkout works

The client refreshes availability and prices, then calls `place_order` with a UUID and the expected prices and total. PostgreSQL validates the request, checks the schedule, locks the relevant records, recalculates totals and writes the order and its item snapshots atomically. It limits submissions to five per phone and 30 per request source in ten minutes. The source limit depends on trusted proxy headers. Monitor abnormal traffic and enforce appropriate gateway limits in production.

An identical retry with the same key returns the original receipt. A changed payload cannot reuse the key. The database status starts at **Awaiting WhatsApp Confirmation**. The browser opens a prefilled `wa.me` link and the customer sends it manually. **Retry WhatsApp** reopens the same receipt without another order. The draft is held in memory, so keep the success page open until sent. Local storage holds cart quantities and the admin theme. A pending attempt hash and opaque key live in session storage.

## Tests and local integration

```sh
npm test
npm run build
npm run preview
```

The Node tests cover pricing, cart and checkout rules, WhatsApp formatting, exports and consistency of the SQL files. Preview runs on port 4173. For integration tests use a **disposable local project** with Docker, the Supabase CLI and Chrome. The checked-in CLI config uses ports 56420–56422. Run from this directory with no other instance of the test running.

```sh
npx supabase start -x studio,postgres-meta,mailpit,edge-runtime,logflare,vector,supavisor,imgproxy
docker cp supabase/tests/checkout.sql supabase_db_akb-develop:/tmp/akb-checkout.sql
docker exec supabase_db_akb-develop psql -U postgres -v ON_ERROR_STOP=1 -f /tmp/akb-checkout.sql
npx supabase status -o env | node tools/browser-test.mjs
npx supabase stop
```

The SQL suite rolls back test rows. The browser suite accepts loopback port 56421 only, creates a temporary staff account, exercises Auth, Storage, Realtime, order processing and responsive layouts, and cleans up its records. It temporarily changes local settings. WhatsApp windows are intercepted so no messages are sent. Screenshots and the local test build remain under the ignored `.local-tests/` directory. Keep CLI credentials private.
