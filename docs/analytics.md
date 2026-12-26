# Google Analytics setup

Vue Router owns storefront page views. In the web stream, open Enhanced measurement → Page views → Show advanced settings and clear **Page changes based on browser history events**. Keep `send_page_view: false` in the tag configuration. That option suppresses the initial automatic view but does not disable history tracking. The stream setting applies to every deployment using the same measurement ID.

After changing the tag or stream, use a fresh browser session. Accept analytics on Home, navigate to Menu and return to Home. Check for exactly three `page_view` events in the GA collect requests, including batched POST bodies. Compare the session ID with Realtime. Counting only dataLayer commands misses automatic history events.

1. In Google Analytics, create the AKB Shawarma Spot property with India as the reporting time zone and INR as currency. Create a web stream for https://akb-shawarma-spot.netlify.app.
2. Disable Enhanced Measurement for the stream. The router sends page views, and manual events intentionally omit link destinations, raw search terms and form values.
3. In the Netlify build environment, add `VITE_GA_MEASUREMENT_ID` and set `VITE_ANALYTICS_ENABLED=true`. Redeploy after changing these values. Use a separate GA property for preview traffic and opt in explicitly. Vite development builds skip tracking.
4. To validate, temporarily set `VITE_ANALYTICS_DEBUG=true`. Accept analytics on the deployed site and inspect DebugView. Test reject and withdrawal separately, inspect Realtime, and confirm there is one page view per public navigation. Turn debug mode off after verification.
5. Mark `order_submitted` and `purchase` as separate key events. Register event-scoped dimensions for `page_category` and `fulfillment` if needed. Use Traffic acquisition for campaign reports and Ecommerce purchases for purchase revenue.
6. In Explore, create an open funnel for page view, menu page view, select item, add to cart, view cart, begin checkout, order submitted, WhatsApp checkout click, order confirmed and purchase. Compare each stage to its preceding stage with one consistent reporting window. WhatsApp clicks represent handoff attempts. GA does not observe the customer's Send action.

## Server setup

Apply the Supabase analytics migration before commissioning server collection. The Edge Function requires `GA_MEASUREMENT_ID`, `GA_API_SECRET` and a separate random `GA_WORKER_TOKEN` in Supabase secrets. Deploy `ga4-orders` and configure an authenticated scheduler to POST to the function once per minute with the worker token as the bearer token. Keep the token in the scheduler's secret store. Never place either secret in a Vite variable.

Purchase delivery requires a completed and paid order with browser consent and a valid Google client ID. Older orders and orders without attribution remain in Supabase reporting. The worker retries failed deliveries, limits attempts and uses the order number as the stable transaction ID. GA's collection endpoint acknowledges receipt even for some invalid payloads, so use the Measurement Protocol debug endpoint with a test property and verify the results in Realtime before commissioning the scheduled worker.

The Analytics page shows Supabase operational results and links to Google Analytics. To enable its GA4 summary, enable Google Analytics Data API in Google Cloud and add a service account to the property as Viewer. Set `GA_PROPERTY_ID` to the numeric property ID, `GA_REPORT_CREDENTIALS` to the service account JSON, and `GA_REPORT_ORIGINS` to a comma-separated list of exact permitted website origins in Supabase secrets. Deploy `ga4-report`. The endpoint checks the Supabase admin role before fetching or serving cached report data. The public measurement ID grants no report access.

## Privacy

Optional analytics is off until accepted. When enabled, it measures public page categories, menu activity and order milestones. It omits checkout contact fields, addresses, message bodies, private links and raw search text. Analytics Preferences allows customers to withdraw consent. Consent withdrawal stops browser collection and requests removal of associated server attribution. Historical events already sent remain subject to the GA property's retention settings.
