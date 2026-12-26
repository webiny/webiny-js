interface ErrorLike {
    code?: unknown;
    name?: unknown;
}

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
