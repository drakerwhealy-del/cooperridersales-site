# Online store setup

The storefront is being prepared for U.S.-only shipping, Stripe card checkout, and live Shippo carrier rates. Local route delivery remains an optional alternative. Checkout is intentionally disabled: the preview cannot take payment or create a shipping label.

## Shipping data needed

Fill in `shipping-data-template.csv` with verified packed weights and dimensions for each product. Use ounces and inches. Set `shipping_class` only after confirming carrier restrictions with the supplier and chosen carrier; do not assume chemicals or pest-control products can ship as ordinary parcels. The current catalog includes products that may need special handling.

Live rates also need the ship-from address and a packing plan. Item measurements alone do not describe how multiple items will fit in boxes, so the final packing rules must be verified before charging shipping at checkout.

## Accounts and secrets

Create Stripe and Shippo accounts and use their test credentials first. Keep all API keys server-side as Cloudflare Pages secrets; never add them to HTML or the browser. The checkout endpoint currently returns a clear not-ready response and does not create sessions or charges.

Before any live launch, configure and test:

- Stripe test and live secret keys, webhook signing secret, and success/cancel URLs.
- Shippo test and live tokens, verified ship-from address, and supported carrier services.
- Customer payment receipts and merchant order notifications.
- Product prices, package data, shipping restrictions, sales tax settings, and fulfillment steps.

## Local preview

Run the site and Pages Functions locally from this directory:

```sh
npx wrangler pages dev .
```

Then open `http://localhost:8788`. This is a local preview and is not public. The checkout status will remain disabled until the shipping data and payment/shipping integrations are implemented and configured.
