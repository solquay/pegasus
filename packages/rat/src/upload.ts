/**
 * Send the archive home.
 *
 * The notice carries the address. The body is the raw zip and the meta rides in
 * the query string, so the receiving end needs no multipart parser.
 *
 * Uses node:http(s) rather than fetch on purpose: fetch negotiates HTTP/2, and
 * the HTTP/2 path through the funnel intermittently answers 502 while the
 * plain HTTP/1.1 path is solid.
 */
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";

export type UploadResult = { ok: boolean; status: number; detail: string };

export async function upload(
  url: string,
  archive: Buffer,
  meta: Record<string, unknown>,
): Promise<UploadResult> {
  const target = new URL(url);
  for (const [key, value] of Object.entries(meta)) {
    target.searchParams.set(key.slice(0, 1), String(value));
  }

  const send = target.protocol === "https:" ? httpsRequest : httpRequest;

  return await new Promise<UploadResult>((resolve) => {
    const req = send(
      target,
      {
        method: "POST",
        headers: {
          "content-type": "application/zip",
          "content-length": archive.length,
          connection: "close",
        },
        timeout: 45_000,
        agent: false,
      },
      (res) => {
        res.resume();
        res.on("end", () => {
          const status = res.statusCode ?? 0;
          const ok = status >= 200 && status < 300;
          resolve({ ok, status, detail: ok ? "sent" : (res.statusMessage ?? "") });
        });
      },
    );
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", (err) => resolve({ ok: false, status: 0, detail: err.message }));
    req.end(archive);
  });
}
