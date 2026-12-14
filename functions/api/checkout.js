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
    return json({ enabled: false });
  }
  return json({ error: "Card payments are not enabled" }, 405);
}
