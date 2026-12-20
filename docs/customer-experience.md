# Customer experience upgrade

The storefront uses the existing catalog, Pinia cart, Supabase checkout and WhatsApp flow. Public product demand is computed from completed orders in Supabase. Only product IDs and quantities leave the aggregate function.

Place returning customers near useful actions with a greeting, menu search and compact hero. Use the same food cards across recommendations, history and catalog. Review combo replacements before applying them. Keep the three checkout steps on the same page so the form and cart state survive navigation between steps.

## Configure the storefront

Open Website Settings to manage welcome messages, personalization, the sales ranking period and homepage sections. Section names can be reordered or omitted. Use Products, Categories, Combos and Offers to enter Tamil content. Enable Featured on products for the sales fallback and enable Prioritize in recommendations on selected combos.

## Verification

Run `npm test` for the existing regression suite and Vitest. Run `node tools/experience-preview.mjs` to check the hosted preview in Chrome. The preview check stops at order confirmation before submission.

| Preview viewport | LCP | CLS |
| --- | ---: | ---: |
| 390 px | 2.84 s | 0.026 |
| 768 px | 3.81 s | 0.025 |
| 1440 px | 2.63 s | 0.017 |

These were individual desktop Chrome runs at different viewport widths. They are useful for layout regression checks. The Lighthouse performance score and mobile network target still need a throttled run.
