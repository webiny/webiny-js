// What `ErrorLogFields.from` reads from a caught value: only these two, and only when strings.
interface ErrorLike {
    code?: unknown;
    name?: unknown;
}

// The only parts of a caught value a notification log carries: its `code` and `name`, and only
// when they are strings. Never the message (it can embed addresses or tokens), never the error
// object. A `BaseError` subclass reports `"Error"` as its name.
export class ErrorLogFields {
    private constructor(
        public readonly errorCode: string | undefined,
        public readonly errorName: string | undefined
    ) {}

    static from(error: unknown): ErrorLogFields {
        const source: ErrorLike = typeof error === "object" && error !== null ? error : {};
        const errorCode = typeof source.code === "string" ? source.code : undefined;
        const errorName = typeof source.name === "string" ? source.name : undefined;
        return new ErrorLogFields(errorCode, errorName);
    }
}
