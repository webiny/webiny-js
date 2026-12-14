/**
 * The parameters of a token, device authorization or revocation request:
 * `application/x-www-form-urlencoded` (RFC 6749 §4.1.3) as a string or bytes, whichever the
 * transport hands over. A JSON object some clients send instead is read the same way. A parameter
 * that appears more than once is refused by the caller, so only its first value is kept and the
 * repeat is reported.
 */
export class FormParams {
    static readonly BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

    private constructor(
        private readonly params: Record<string, string>,
        private readonly repeatedNames: string[]
    ) {}

    static parse(body: unknown): FormParams {
        // Without a prototype: `constructor` or `__proto__` is a parameter name like any other.
        const params: Record<string, string> = Object.create(null);
        const repeated: string[] = [];

        const text = FormParams.toText(body);
        if (text !== null) {
            new URLSearchParams(text).forEach((value, key) => {
                if (Object.hasOwn(params, key)) {
                    repeated.push(key);
                    return;
                }
                params[key] = value;
            });
            return new FormParams(params, repeated);
        }

        if (body && typeof body === "object") {
            for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
                if (typeof value === "string") {
                    params[key] = value;
                }
            }
        }
        return new FormParams(params, repeated);
    }

    get(name: string): string | undefined {
        return Object.hasOwn(this.params, name) ? this.params[name] : undefined;
    }

    /** The names of parameters sent more than once, in the order they repeated. */
    repeated(): string[] {
        return [...this.repeatedNames];
    }

    /** Every parameter, by name, each with its first value. */
    toRecord(): Record<string, string> {
        return Object.assign(Object.create(null), this.params);
    }

    private static toText(body: unknown): string | null {
        if (typeof body === "string") {
            return FormParams.decodeIfBase64(body.trim());
        }
        if (Buffer.isBuffer(body) || body instanceof Uint8Array) {
            return Buffer.from(body).toString("utf8");
        }
        return null;
    }

    /*
     * API Gateway hands over a form body base64-encoded, without saying so to the route (the event's
     * `isBase64Encoded` doesn't reach it). A form body always has a `=` before its end, which base64
     * never does, so a body that is all base64 is decoded, and kept if what comes out is a form.
     */
    private static decodeIfBase64(text: string): string {
        if (!FormParams.BASE64_PATTERN.test(text)) {
            return text;
        }
        const decoded = Buffer.from(text, "base64").toString("utf8");
        return decoded.includes("=") ? decoded : text;
    }
}
