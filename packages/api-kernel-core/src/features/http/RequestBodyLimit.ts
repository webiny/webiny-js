/** How large a request body may be. It's held whole in memory, so every transport needs a limit. */
export class RequestBodyLimit {
    private constructor(public readonly maxBytes: number) {}

    /** The project's own limit, or the transport's default when none is set. */
    static fromEnv(
        env: Record<string, string | undefined>,
        defaultMaxBytes: number
    ): RequestBodyLimit {
        const configured = Number(env.WEBINY_API_MAX_REQUEST_BODY_BYTES);
        if (Number.isFinite(configured) && configured > 0) {
            return new RequestBodyLimit(configured);
        }
        return new RequestBodyLimit(defaultMaxBytes);
    }

    /** `NaN`, the length of a body that declares none, never exceeds it. */
    isExceededBy(bytes: number): boolean {
        return bytes > this.maxBytes;
    }
}
