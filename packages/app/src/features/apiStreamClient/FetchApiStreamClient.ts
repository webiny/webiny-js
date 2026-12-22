import { createImplementation } from "@webiny/di";
import { ApiStreamClient, ApiStreamRequestError } from "./abstractions.js";
import { EnvConfig } from "~/features/envConfig/index.js";
import { toPayloadHash } from "./toPayloadHash.js";

function toFetchHeaders(headers: ApiStreamClient.Headers = {}): Record<string, string> {
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(headers)) {
        if (value !== undefined) {
            result[key] = String(value);
        }
    }
    return result;
}

function joinUrl(base: string, path: string): string {
    return `${base.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

/**
 * Streaming routes answer with a normal JSON error for anything they detect BEFORE opening the
 * stream (unknown file, no permission, bad input), which is why those arrive here as a non-2xx
 * rather than as an in-stream event.
 */
async function toRequestError(response: Response): Promise<ApiStreamRequestError> {
    let message = `Request failed with status ${response.status}.`;
    let code: string | undefined;
    let data: unknown;

    try {
        const json = await response.json();
        if (json?.message) {
            message = json.message;
        }
        if (json?.code) {
            code = json.code;
        }
        data = json?.data;
    } catch {
        // Non-JSON error body — keep the status-based message.
    }

    return new ApiStreamRequestError(message, response.status, code, data);
}

class ApiStreamClientImpl implements ApiStreamClient.Interface {
    private readonly apiUrl: string;

    constructor(envConfig: EnvConfig.Interface) {
        // The API root, not `graphqlApiUrl` — streaming routes live beside /graphql, not under it.
        this.apiUrl = envConfig.get("apiUrl");
    }

    async execute(params: ApiStreamClient.Request): Promise<ApiStreamClient.Response> {
        const hasBody = params.body !== undefined;

        const headers: Record<string, string> = { accept: "text/event-stream" };
        if (hasBody) {
            headers["content-type"] = "application/json";
        }
        Object.assign(headers, toFetchHeaders(params.headers));

        const body = hasBody ? JSON.stringify(params.body) : undefined;
        const url = joinUrl(this.apiUrl, params.path);

        /*
         * CloudFront's Origin Access Control signs this request but does not hash the body — it trusts
         * this header for the payload hash, and the Function URL's authorizer checks it against the
         * body it received. Without it a POST carrying a body is rejected with
         * `InvalidSignatureException`, while a bodyless one succeeds. Harmless on transports that do
         * not sign.
         */
        if (body !== undefined) {
            headers["x-amz-content-sha256"] = await toPayloadHash(body);
        }

        let response: Response;
        try {
            // Always POST. A streaming route is an action, and POST keeps the parameters in a body
            // rather than a cacheable URL — CloudFront caches GET/HEAD.
            response = await fetch(url, {
                method: "POST",
                headers,
                body,
                signal: params.signal
            });
        } catch (err) {
            // Preserve an abort: it isn't a network failure and callers need to tell them apart.
            if (err instanceof DOMException && err.name === "AbortError") {
                throw err;
            }
            throw new Error(`Network error: ${(err as Error).message}`);
        }

        if (!response.ok) {
            throw await toRequestError(response);
        }

        if (!response.body) {
            throw new ApiStreamRequestError(
                "The response carried no readable body.",
                response.status
            );
        }

        return response;
    }
}

export const FetchApiStreamClient = createImplementation({
    abstraction: ApiStreamClient,
    implementation: ApiStreamClientImpl,
    dependencies: [EnvConfig]
});
