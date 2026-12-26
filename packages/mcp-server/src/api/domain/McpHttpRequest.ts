// Hop-by-hop and framing headers: the body is handed on as text, so these no longer describe it.
const DROPPED_HEADERS = new Set(["content-length", "transfer-encoding", "connection", "host"]);

const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

// The body as text. JSON never matches the base64 alphabet as a whole (it starts with `{` or `[`).
function toBodyText(body: unknown): string | null {
    if (body === undefined || body === null || body === "") {
        return null;
    }
    if (typeof body === "string") {
        const trimmed = body.trim();
        if (BASE64_PATTERN.test(trimmed)) {
            return Buffer.from(trimmed, "base64").toString("utf8");
        }
        return body;
    }
    if (Buffer.isBuffer(body) || body instanceof Uint8Array) {
        return Buffer.from(body).toString("utf8");
    }
    return JSON.stringify(body);
}

export interface McpHttpRequestInput {
    method: string;
    headers: Record<string, string>;
    body: unknown;
}

/**
 * A request to the MCP endpoint, whichever way the transport hands it over, as the web-standard
 * `Request` the MCP SDK's Streamable HTTP transport reads. The body may arrive as text, as bytes, as
 * base64 from API Gateway, or already parsed; it goes on as the JSON text the client sent.
 */
export class McpHttpRequest {
    private constructor(
        private readonly method: string,
        private readonly headers: Record<string, string>,
        private readonly text: string | null
    ) {}

    static from(input: McpHttpRequestInput): McpHttpRequest {
        const headers: Record<string, string> = {};
        for (const [name, value] of Object.entries(input.headers ?? {})) {
            if (typeof value === "string" && !DROPPED_HEADERS.has(name.toLowerCase())) {
                headers[name.toLowerCase()] = value;
            }
        }
        return new McpHttpRequest(input.method.toUpperCase(), headers, toBodyText(input.body));
    }

    /** The request, addressed to the endpoint at `url`. */
    toWebRequest(url: string): Request {
        return new Request(url, {
            method: this.method,
            headers: this.headers,
            body: this.text
        });
    }
}
