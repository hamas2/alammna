const FIREBASE_TOTAL_URL = "https://max-pro-d00ef-default-rtdb.firebaseio.com/stats/total.json";

export async function onRequest(context) {
  if (context.request.method !== "GET" && context.request.method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  try {
    const res = await fetch(FIREBASE_TOTAL_URL, {
      cf: { cacheTtl: 0, cacheEverything: false },
      headers: { "Cache-Control": "no-cache" }
    });

    if (!res.ok) {
      return new Response(JSON.stringify({ ok: false }), {
        status: 502,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store"
        }
      });
    }

    const raw = await res.json();
    const total = Number(raw);

    if (!Number.isFinite(total) || total < 0) {
      return new Response(JSON.stringify({ ok: false }), {
        status: 502,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store"
        }
      });
    }

    return new Response(JSON.stringify({ ok: true, total: Math.floor(total) }), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "Access-Control-Allow-Origin": "https://alammna.us.ci"
      }
    });
  } catch (_) {
    return new Response(JSON.stringify({ ok: false }), {
      status: 502,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
      }
    });
  }
}
