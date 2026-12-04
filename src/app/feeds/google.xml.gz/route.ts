import { googleFeedChunks } from "@/lib/server/feed/google-merchant";

export const dynamic = "force-dynamic";
// Vercel Hobby maximum; a streamed response is not subject to the 4.5 MB body limit
export const maxDuration = 300;

/** ?limit=N for smoke tests; the full catalog otherwise */
const MAX_LIMIT = 1000;

function parseLimit(raw: string | null): number | undefined {
  if (!raw || !/^\d+$/.test(raw)) return undefined;
  const limit = Number(raw);
  return limit > 0 ? Math.min(limit, MAX_LIMIT) : undefined;
}

/**
 * Google Merchant Center product feed, fetched once a day as one gzip file. Generated on every request
 * from a MongoDB cursor and compressed on the fly; the stream is pull-based, so a slow reader slows the
 * cursor down instead of filling memory. Lives outside /api/ because robots.txt disallows that path.
 */
export async function GET(request: Request): Promise<Response> {
  const chunks = googleFeedChunks({ limit: parseLimit(new URL(request.url).searchParams.get("limit")) });

  // The first chunk (channel preamble) needs the database: fail with a retryable status, not a broken file
  let first: IteratorResult<string, void>;
  try {
    first = await chunks.next();
  } catch (error) {
    console.error("[feeds/google] feed could not start", error);
    return new Response("Feed temporarily unavailable", {
      status: 503,
      headers: { "Cache-Control": "no-store", "Retry-After": "600", "X-Robots-Tag": "noindex" },
    });
  }

  const encoder = new TextEncoder();
  let pending: IteratorResult<string, void> | null = first;
  // The reader went away (client disconnect): the chunk a pull was waiting for has nowhere to go
  let cancelled = false;
  const xml = new ReadableStream<Uint8Array<ArrayBuffer>>({
    async pull(controller) {
      try {
        const { value, done } = pending ?? (await chunks.next());
        pending = null;
        if (cancelled) return;
        if (done) controller.close();
        else controller.enqueue(encoder.encode(value));
      } catch (error) {
        if (cancelled) return;
        // Abort the response: an unterminated gzip/XML file is rejected by Google, a truncated catalog is not
        console.error("[feeds/google] feed failed mid-stream", error);
        controller.error(error);
      }
    },
    async cancel() {
      cancelled = true;
      // Runs the generator's finally block, which closes the MongoDB cursor
      await chunks.return(undefined);
    },
  });

  return new Response(xml.pipeThrough(new CompressionStream("gzip")), {
    headers: {
      "Content-Type": "application/gzip",
      "Content-Disposition": 'attachment; filename="google.xml.gz"',
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
