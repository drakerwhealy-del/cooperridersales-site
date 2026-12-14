function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

export async function onRequest({ request }) {
  if (request.method === "GET") {
    return json({
      enabled: false,
      reason: "Checkout is in test setup. Product shipping details, Stripe, and Shippo must be configured before orders can be placed."
    });
  }
  if (request.method === "POST") {
    return json({ error: "Checkout is not configured; no payment was taken" }, 503);
  }
  return json({ error: "Method not allowed" }, 405);
}
