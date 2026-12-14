# Order email backend

The site uses a Cloudflare Pages Function at `functions/api/order.js` to email submitted orders. The function sends plain-text order details through Resend; it does not take payment or store orders. The existing card-payment option stays disabled.

## Configure email

1. Create a Resend account and verify a sender domain you control.
2. Create a Resend API key.
3. Configure these values for the Cloudflare Pages project:
   - `RESEND_API_KEY`: the Resend API key (store as a secret).
   - `RESEND_FROM`: a sender address on the verified domain, such as `Cooperrider Sales <orders@example.com>`.
   - `ORDER_TO`: optional; defaults to `cooperridersales@gmail.com`.
4. Redeploy the Pages project after adding the variables.

Keep the API key out of HTML, source control, and browser code. For local development, create a `.dev.vars` file beside `index.html`:

```dotenv
RESEND_API_KEY=re_your_secret_key
RESEND_FROM="Cooperrider Sales <orders@your-verified-domain.com>"
ORDER_TO=cooperridersales@gmail.com
```

`.dev.vars` is git-ignored. Never put a real API key in the website files or share it in chat.

## Deploy and preview

Cloudflare Pages Functions must be deployed with the `functions` directory. A static drag-and-drop upload does not run the order endpoint. Use a Git-connected Pages project with this directory as its root, or deploy with Wrangler:

```sh
npx wrangler pages dev .
npx wrangler pages deploy . --project-name YOUR_PAGES_PROJECT
```

The first command runs a local preview; the second deploys the site. Configure the email variables in Cloudflare before expecting order emails. Without them, the endpoint responds with a configuration error rather than showing a false success.

Orders are emailed for manual confirmation. Product prices supplied by the browser are estimates and must not be treated as final totals.
