// The filename identifies this specific encoding, so cached byte ranges never mix revisions.
const trailerFile = "media/nailong-30948115.mp4";
const trailerSize = 19962064;

function trailerRange(header) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (!match[1] && !match[2])) return null;
  const offset = match[1] ? Number(match[1]) : Math.max(0, trailerSize - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), trailerSize - 1) : trailerSize - 1;
  return offset <= end ? {offset, length: end - offset + 1} : null;
}

async function serveTrailer(request, bucket) {
  if (!["GET", "HEAD"].includes(request.method)) {
    return new Response(null, {status: 405, headers: {Allow: "GET, HEAD"}});
  }
  const requested = request.headers.get("Range");
  const range = requested ? trailerRange(requested) : null;
  if (requested && !range) {
    return new Response(null, {status: 416, headers: {"Content-Range": "bytes */" + trailerSize}});
  }
  const head = request.method === "HEAD";
  const object = bucket && (head ? await bucket.head(trailerFile) :
    await bucket.get(trailerFile, range ? {range} : {}));
  if (!object || object.size !== trailerSize) {
    return new Response(null, {status: 404, headers: {"Cache-Control": "no-store"}});
  }
  const headers = {
    "Content-Type": "video/mp4",
    "Accept-Ranges": "bytes",
    "Content-Length": String(range ? range.length : trailerSize),
    "Cache-Control": "public, max-age=31536000, immutable, no-transform",
    "X-Content-Type-Options": "nosniff"
  };
  if (object.httpEtag) headers.ETag = object.httpEtag;
  if (range) headers["Content-Range"] =
    `bytes ${range.offset}-${range.offset + range.length - 1}/${trailerSize}`;
  return new Response(head ? null : object.body, {status: range ? 206 : 200, headers});
}
