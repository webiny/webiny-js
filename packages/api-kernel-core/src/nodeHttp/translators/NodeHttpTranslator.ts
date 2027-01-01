// Translator: converts a Node `IncomingMessage` into Webiny's transport-agnostic IHttpRequest.
// Not an Adapter (which implies interface compatibility).
import type { IncomingMessage } from "node:http";
import { RequestBody } from "~/index.js";
import { RequestBodyLimit } from "~/index.js";
import { RequestBodyTooLargeError } from "~/index.js";
import type { IHttpRequest } from "~/index.js";

/*
 * The whole body is held in memory, so it needs a ceiling: without one, a single large request to
 * any path, even an unauthenticated one, could exhaust the heap. The default leaves room for the
 * SDK's uploads (single files up to 100 MB, multipart parts of 50 MB).
 */
const DEFAULT_MAX_BODY_BYTES = 128 * 1024 * 1024;

async function readBody(req: IncomingMessage): Promise<any> {
    const limit = RequestBodyLimit.fromEnv(process.env, DEFAULT_MAX_BODY_BYTES);

    // Refuse a declared oversize body before reading any of it.
    const declaredLength = Number(req.headers["content-length"]);
    if (limit.isExceededBy(declaredLength)) {
        throw new RequestBodyTooLargeError(limit.maxBytes);
    }

    return new Promise((resolve, reject) => {
        // Collect raw Buffer chunks — do NOT string-concat: `raw += chunk` utf8-decodes each chunk and
        // corrupts binary bodies (e.g. multipart/form-data file uploads), making them unparseable.
        const chunks: Buffer[] = [];
        let receivedBytes = 0;

        const onData = (chunk: Buffer | string) => {
            const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            receivedBytes += buffer.length;
            if (limit.isExceededBy(receivedBytes)) {
                // A chunked body has no declared length, so it can only be caught while reading.
                req.off("data", onData);
                req.off("end", onEnd);
                chunks.length = 0;
                reject(new RequestBodyTooLargeError(limit.maxBytes));
                return;
            }
            chunks.push(buffer);
        };

        const onEnd = () => {
            if (chunks.length === 0) {
                resolve(undefined);
                return;
            }
            // Throwing inside an event listener would be uncaught, so failures reject instead.
            try {
                const buffer = Buffer.concat(chunks);
                const body = RequestBody.decode(req.headers["content-type"], buffer);
                resolve(body);
            } catch (error) {
                reject(error);
            }
        };

        req.on("data", onData);
        req.on("end", onEnd);
        req.on("error", reject);
    });
}

function parseQuery(url: string): Record<string, string> {
    const idx = url.indexOf("?");
    if (idx === -1) {
        return {};
    }
    const result: Record<string, string> = {};
    new URLSearchParams(url.slice(idx + 1)).forEach((v, k) => {
        result[k] = v;
    });
    return result;
}

/**
 * Translate a Node `IncomingMessage` into an `IHttpRequest` (method, path, headers, query, body).
 * Consumed by `NodeHttpRouterHandler` before routing through the shared `HttpRouter`.
 */
export async function nodeHttpRequestFromIncomingMessage(
    req: IncomingMessage
): Promise<IHttpRequest> {
    const url = req.url || "/";
    const qIdx = url.indexOf("?");

    return {
        method: req.method || "GET",
        path: qIdx === -1 ? url : url.slice(0, qIdx),
        headers: req.headers as Record<string, string>,
        query: parseQuery(url),
        pathParameters: {},
        body: await readBody(req)
    };
}
