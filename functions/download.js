const APK_URL = "https://raw.githubusercontent.com/hamas2/alammna/main/Alammna%2B.apk";
const APK_FILENAME = "Alammna+.apk";

export async function onRequest(context) {
  const { request } = context;

  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const upstreamHeaders = new Headers({
    "User-Agent": "AlammnaPlus-DownloadProxy/3.5.7"
  });

  const range = request.headers.get("Range");
  if (range) {
    upstreamHeaders.set("Range", range);
  }

  const upstream = await fetch(APK_URL, {
    method: request.method,
    headers: upstreamHeaders,
    redirect: "follow"
  });

  if (!upstream.ok && upstream.status !== 206) {
    return Response.redirect(APK_URL, 302);
  }

  const headers = new Headers();
  headers.set("Content-Type", "application/vnd.android.package-archive");
  headers.set(
    "Content-Disposition",
    `attachment; filename="${APK_FILENAME}"; filename*=UTF-8''Alammna%2B.apk`
  );
  headers.set("Cache-Control", "public, max-age=3600");
  headers.set("Accept-Ranges", "bytes");
  headers.set("X-Content-Type-Options", "nosniff");

  const contentLength = upstream.headers.get("Content-Length");
  if (contentLength) headers.set("Content-Length", contentLength);

  const contentRange = upstream.headers.get("Content-Range");
  if (contentRange) headers.set("Content-Range", contentRange);

  const etag = upstream.headers.get("ETag");
  if (etag) headers.set("ETag", etag);

  return new Response(request.method === "HEAD" ? null : upstream.body, {
    status: upstream.status,
    headers
  });
}
