import { BaseError } from "./BaseError.js";

export type DomainErrorData = Record<string, any> | undefined;

export interface DomainErrorInput {
    code?: string | null;
    message: string;
    data?: DomainErrorData | null;
    reason?: unknown;
    stack?: string;
}

interface ErrorLike {
    code?: unknown;
    message?: unknown;
    data?: unknown;
    stack?: unknown;
}

const DEFAULT_MESSAGE = "The operation failed.";

/*
 * The generic domain error. A repository wraps whatever its gateway threw into one with
 * `DomainError.from(error)`, so nothing above the repository depends on the gateway layer.
 *
 * It keeps the original error's `code`, `message` and `data` unchanged, and the original itself as
 * `reason`. A failure that comes with no code of its own gets `DomainError.DEFAULT_CODE`.
 *
 * `code` is typed `string & {}`, so in a union with specific domain errors their literal codes
 * still autocomplete in `error.is(...)` and `error.code === ...`, and `error.is(code)` with a code
 * no member declares narrows to `DomainError`.
 */
export class DomainError extends BaseError<DomainErrorData> {
    public static readonly DEFAULT_CODE = "Core/Error/Unknown";

    public readonly code: string & {};
    /**
     * The error this one was created from, as it was thrown (for example a gateway's error).
     */
    public readonly reason: unknown;

    public constructor(input: DomainErrorInput) {
        super({ message: input.message, data: input.data ?? undefined }, { stack: input.stack });
        this.name = "DomainError";
        this.code = input.code || DomainError.DEFAULT_CODE;
        this.reason = input.reason;
    }

    /**
     * Returns `error` when it already is a `DomainError`. Anything else becomes one, with the
     * original as `reason`: an object keeps its own `code`, `message` and `data` when it has them,
     * and any other value becomes the message, with the default code.
     */
    public static from(error: unknown): DomainError {
        if (error instanceof DomainError) {
            return error;
        }

        if (error && typeof error === "object") {
            return fromErrorLike(error as ErrorLike);
        }

        return new DomainError({
            message: error ? String(error) : DEFAULT_MESSAGE,
            reason: error
        });
    }
}

function fromErrorLike(source: ErrorLike): DomainError {
    const input: DomainErrorInput = { message: DEFAULT_MESSAGE, reason: source };
    if (typeof source.message === "string" && source.message) {
        input.message = source.message;
    }
    if (typeof source.code === "string") {
        input.code = source.code;
    }
    if (source.data && typeof source.data === "object") {
        input.data = source.data as Record<string, any>;
    }
    if (typeof source.stack === "string") {
        input.stack = source.stack;
    }
    return new DomainError(input);
}
