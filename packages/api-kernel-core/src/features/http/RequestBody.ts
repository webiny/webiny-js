import { parseJsonBody } from "./parseJsonBody.js";

/** What a route gets as `request.body`, the same on every transport. */
export class RequestBody {
    static decode(contentType: string | null | undefined, bytes: Buffer): unknown {
        const type = (contentType ?? "").toLowerCase();
        if (type.includes("application/json")) {
            const text = bytes.toString("utf8");
            try {
                return parseJsonBody(text);
            } catch {
                return text;
            }
        }
        if (type.startsWith("text/") || type.includes("application/x-www-form-urlencoded")) {
            return bytes.toString("utf8");
        }
        /*
         * Everything else (multipart/form-data file uploads, octet-stream, or an unlabeled raw PUT
         * body like a multipart upload part) is binary, so routes get the raw bytes. Decoding these
         * as utf8 would corrupt the payload.
         */
        return bytes;
    }
}
