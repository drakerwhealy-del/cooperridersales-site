const DEFAULT_ORDER_TO = "cooperridersales@gmail.com";
const MAX_BODY_BYTES = 32_000;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

function cleanText(value, maxLength) {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLength);
}

function cleanLine(value, maxLength) {
  return cleanText(value, maxLength).replace(/[\r\n]+/g, " ");
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function onRequest({ request, env }) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_BODY_BYTES) {
    return json({ error: "Order is too large" }, 413);
  }

  let body;
  try {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
      return json({ error: "Order is too large" }, 413);
    }
    body = JSON.parse(rawBody);
  } catch {
    return json({ error: "Invalid JSON request" }, 400);
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json({ error: "Invalid order" }, 400);
  }

  const customerInput = body.customer;
  const deliveryInput = body.delivery;
  if (
    !customerInput || typeof customerInput !== "object" || Array.isArray(customerInput) ||
    !deliveryInput || typeof deliveryInput !== "object" || Array.isArray(deliveryInput)
  ) {
    return json({ error: "Customer and delivery details are required" }, 400);
  }

  const customer = {
    name: cleanLine(customerInput.name, 120),
    business: cleanLine(customerInput.business, 160),
    phone: cleanLine(customerInput.phone, 40),
    email: cleanLine(customerInput.email, 254),
    po: cleanLine(customerInput.po, 100)
  };
  if (customer.name.length < 2 || customer.phone.length < 7) {
    return json({ error: "A customer name and valid phone number are required" }, 400);
  }
  if (customer.email && !validEmail(customer.email)) {
    return json({ error: "Customer email address is invalid" }, 400);
  }

  const delivery = {
    method: deliveryInput.method,
    day: cleanText(deliveryInput.day, 500),
    street: cleanLine(deliveryInput.street, 200),
    city: cleanLine(deliveryInput.city, 100),
    st: cleanLine(deliveryInput.st, 40),
    zip: cleanLine(deliveryInput.zip, 20)
  };
  if (delivery.method !== "route" && delivery.method !== "ship") {
    return json({ error: "Choose route delivery or shipping" }, 400);
  }
  if (
    delivery.method === "ship" &&
    (!delivery.street || !delivery.city || !delivery.st || !delivery.zip)
  ) {
    return json({ error: "Complete the shipping address" }, 400);
  }

  if (!Array.isArray(body.items) || body.items.length > 100) {
    return json({ error: "Invalid order items" }, 400);
  }
  const items = [];
  for (const input of body.items) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      return json({ error: "Invalid order item" }, 400);
    }
    const name = cleanLine(input.name, 180);
    const qty = Number(input.qty);
    const price = Number(input.price);
    if (
      !name ||
      !Number.isInteger(qty) ||
      qty < 1 ||
      qty > 10_000 ||
      !Number.isFinite(price) ||
      price < 0 ||
      price > 100_000
    ) {
      return json({ error: "Invalid order item details" }, 400);
    }
    items.push({ name, qty, price });
  }

  const extraList = cleanText(body.extra_list, 5_000);
  if (!items.length && !extraList) {
    return json({ error: "Add at least one item to the order" }, 400);
  }

  const notes = cleanText(body.notes, 2_000);
  const orderRef = crypto.randomUUID().slice(0, 8).toUpperCase();
  const lines = [
    `Website order ${orderRef}`,
    "",
    "CUSTOMER",
    `Name: ${customer.name}`,
    `Business: ${customer.business || "-"}`,
    `Phone: ${customer.phone}`,
    `Email: ${customer.email || "-"}`,
    `PO number: ${customer.po || "-"}`,
    "",
    "DELIVERY",
    delivery.method === "route"
      ? `Route delivery${delivery.day ? ` — ${delivery.day}` : ""}`
      : `Ship to: ${delivery.street}, ${delivery.city}, ${delivery.st} ${delivery.zip}`,
    "",
    "ITEMS",
    ...items.map(({ name, qty, price }) => {
      const lineTotal = price * qty;
      return price > 0
        ? `${qty} x ${name} — $${price.toFixed(2)} each; $${lineTotal.toFixed(2)} estimated`
        : `${qty} x ${name} — price to confirm`;
    })
  ];

  if (extraList) lines.push("", "ADDITIONAL ITEMS", extraList);
  if (notes) lines.push("", "NOTES", notes);

  const pricedItems = items.filter(item => item.price > 0);
  if (pricedItems.length) {
    const subtotal = pricedItems.reduce((sum, item) => sum + item.price * item.qty, 0);
    lines.push("", `Known-price subtotal: $${subtotal.toFixed(2)}`);
  }
  lines.push("", "Prices, availability, shipping, and any case-break charges require confirmation.");

  const apiKey = env.RESEND_API_KEY;
  const from = cleanLine(env.RESEND_FROM, 254);
  const to = cleanLine(env.ORDER_TO || DEFAULT_ORDER_TO, 254);
  if (!apiKey || !from || !validEmail(to)) {
    return json({ error: "Order email service is not configured" }, 503);
  }

  const email = {
    from,
    to: [to],
    subject: `Website order ${orderRef} — ${customer.business || customer.name}`,
    text: lines.join("\n")
  };
  if (customer.email) email.reply_to = customer.email;

  let response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json"
      },
      body: JSON.stringify(email)
    });
  } catch {
    return json({ error: "Could not reach the order email service" }, 502);
  }

  if (!response.ok) {
    return json({ error: "Order email could not be delivered" }, 502);
  }

  return json({ ok: true, order_ref: orderRef }, 201);
}
