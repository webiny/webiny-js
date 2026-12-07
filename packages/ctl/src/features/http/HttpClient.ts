import { Result } from "@webiny/feature/api";
import { HttpClient as Abstraction } from "./abstractions.js";
import { CtlRuntime } from "~/features/runtime/abstractions.js";
import { NetworkError } from "~/domain/errors.js";

const TIMEOUT_MS = 30_000;

const CERTIFICATE_ERRORS = [
    "SELF_SIGNED_CERT_IN_CHAIN",
    "DEPTH_ZERO_SELF_SIGNED_CERT",
    "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
    "UNABLE_TO_VERIFY_LEAF_SIGNATURE"
];

// Node puts the reason a request failed (`ECONNREFUSED`, a certificate error) in `cause`.
function describeFailure(error: unknown): string {
    if (!(error instanceof Error)) {
        return "the request failed";
    }
    const cause = error.cause;
    if (cause && typeof cause === "object" && "code" in cause && typeof cause.code === "string") {
        if (CERTIFICATE_ERRORS.includes(cause.code)) {
            return `${cause.code}. The server's certificate isn't trusted by Node. For a local certificate authority that your OS trusts, set NODE_USE_SYSTEM_CA=1.`;
        }
        return cause.code;
    }
    return error.message;
}

async function readJson(response: Response): Promise<unknown> {
    const text = await response.text();
    if (!text) {
        return null;
    }
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

class FetchHttpClient implements Abstraction.Interface {
    constructor(private runtime: CtlRuntime.Interface) {}

    async getJson(url: string) {
        return this.send(url, {
            method: "GET",
            headers: { accept: "application/json" }
        });
    }

    async postForm(url: string, params: Record<string, string>) {
        const body = new URLSearchParams(params);
        return this.send(url, {
            method: "POST",
            headers: {
                accept: "application/json",
                "content-type": "application/x-www-form-urlencoded"
            },
            body: body.toString()
        });
    }

    private async send(
        url: string,
        init: RequestInit
    ): Promise<Result<Abstraction.Response, NetworkError>> {
        let response: Response;
        try {
            response = await this.runtime.fetch(url, {
                ...init,
                redirect: "manual",
                signal: AbortSignal.timeout(TIMEOUT_MS)
            });
        } catch (error) {
            const reason = describeFailure(error);
            return Result.fail(new NetworkError(url, reason));
        }

        let body: unknown = null;
        try {
            body = await readJson(response);
        } catch (error) {
            const reason = describeFailure(error);
            return Result.fail(new NetworkError(url, reason));
        }
        return Result.ok({ status: response.status, body });
    }
}

export const HttpClient = Abstraction.createImplementation({
    implementation: FetchHttpClient,
    dependencies: [CtlRuntime]
});
