import { HttpStreamBody } from "@webiny/api-kernel-core";
import type { IHttpResponse } from "@webiny/api-kernel-core";
import { WorkerBodyStream } from "./WorkerBodyStream.js";

interface WorkerResponseInit extends ResponseInit {
    encodeBody?: "automatic" | "manual";
}

// `Response` refuses any body with these, an empty one included.
const STATUSES_WITHOUT_BODY = [101, 204, 205, 304];

// About the connection, not the answer: Cloudflare sets them itself.
const HOP_BY_HOP_HEADERS = [
    "connection",
    "proxy-connection",
    "keep-alive",
    "te",
    "transfer-encoding",
    "upgrade"
];

export class WorkerResponse {
    private constructor(private readonly response: IHttpResponse) {}

    static from(response: IHttpResponse): Response {
        return new WorkerResponse(response).build();
    }

    private build(): Response {
        const headers = this.getHeaders();
        const init: WorkerResponseInit = { status: this.response.statusCode, headers };
        // The body is already compressed. Without this, Cloudflare compresses it a second time.
        if (headers.has("content-encoding")) {
            init.encodeBody = "manual";
        }
        const body = this.getBody();
        return new Response(body, init);
    }

    private getHeaders(): Headers {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.response.headers ?? {})) {
            if (!HOP_BY_HOP_HEADERS.includes(name.toLowerCase())) {
                headers.set(name, String(value));
            }
        }
        for (const cookie of this.response.cookies ?? []) {
            headers.append("set-cookie", cookie);
        }
        return headers;
    }

    private getBody(): ReadableStream<Uint8Array> | Uint8Array<ArrayBuffer> | null {
        const { body, statusCode } = this.response;
        if (body === undefined || body === null || STATUSES_WITHOUT_BODY.includes(statusCode)) {
            return null;
        }
        if (HttpStreamBody.is(body)) {
            return WorkerBodyStream.from(body);
        }
        if (body instanceof Uint8Array) {
            return body as Uint8Array<ArrayBuffer>;
        }
        const text = typeof body === "string" ? body : JSON.stringify(body);
        // Bytes, because `Response` adds a content type to a string.
        return new TextEncoder().encode(text);
    }
}
