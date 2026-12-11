import { Result } from "@webiny/feature/api";
import { OAuthProtocolError } from "./OAuthProtocolError.js";

/**
 * The JSON body of a client registration request (RFC 7591 §3.1), whichever way the transport
 * hands it over: already parsed, as a string or bytes, or base64-encoded by API Gateway (see
 * `FormParams`).
 */
export class JsonBody {
    private static readonly BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;
    // A registration is a few hundred bytes; this leaves plenty of room and nothing more.
    private static readonly MAX_LENGTH = 64 * 1024;

    private constructor(public readonly value: unknown) {}

    static parse(body: unknown): Result<JsonBody, OAuthProtocolError> {
        let text: string | null = null;
        if (typeof body === "string") {
            text = JsonBody.decodeIfBase64(body.trim());
        } else if (Buffer.isBuffer(body) || body instanceof Uint8Array) {
            text = Buffer.from(body).toString("utf8");
        }

        if (text === null) {
            return Result.ok(new JsonBody(body));
        }
        if (text.length > JsonBody.MAX_LENGTH) {
            return Result.fail(
                OAuthProtocolError.invalidClientMetadata("The request body is too large.")
            );
        }

        try {
            return Result.ok(new JsonBody(JSON.parse(text)));
        } catch {
            return Result.fail(
                OAuthProtocolError.invalidClientMetadata("The request body must be a JSON object.")
            );
        }
    }

    // JSON never matches the base64 alphabet as a whole (it starts with `{`), so only base64 is decoded.
    private static decodeIfBase64(text: string): string {
        if (!JsonBody.BASE64_PATTERN.test(text)) {
            return text;
        }
        return Buffer.from(text, "base64").toString("utf8");
    }
}
