import { BaseError } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";

export type GatewayErrorData = Record<string, any> | undefined;

export interface GatewayErrorInput {
    code?: string | null;
    message: string;
    data?: GatewayErrorData | null;
    stack?: string;
}

interface ThrownObject {
    code?: unknown;
    message?: unknown;
    data?: unknown;
    stack?: unknown;
}

const DEFAULT_MESSAGE = "The operation failed.";

/*
 * The only error a gateway throws. A gateway can talk to anything (the API, an upload, local
 * storage), so this error says nothing about the transport: it carries the source's own `code`,
 * `message` and `data`, unchanged. A failure that comes with no code of its own gets
 * `GatewayError.DEFAULT_CODE`, which is the domain layer's default code: the repository wraps this
 * error with `DomainError.from(error)`, which keeps the code.
 *
 * `code` is typed `string & {}`, so in a union with domain errors their literal codes still
 * autocomplete in `error.is(...)` and `error.code === ...`.
 */
export class GatewayError extends BaseError<GatewayErrorData> {
    public static readonly DEFAULT_CODE = DomainError.DEFAULT_CODE;

    public readonly code: string & {};

    public constructor(input: GatewayErrorInput) {
        super({ message: input.message, data: input.data ?? undefined }, { stack: input.stack });
        this.name = "GatewayError";
        this.code = input.code || GatewayError.DEFAULT_CODE;
    }

    /**
     * Returns `error` when it already is a `GatewayError`. Anything else becomes one: an object
     * keeps its own `code`, `message` and `data` when it has them, and any other value becomes the
     * message, with the default code.
     *
     * Repositories use it on what a gateway threw, so a gateway that breaks its contract still
     * yields a `GatewayError`.
     */
    public static from(error: unknown): GatewayError {
        if (error instanceof GatewayError) {
            return error;
        }

        if (error && typeof error === "object") {
            return fromThrownObject(error as ThrownObject);
        }

        const message = error ? String(error) : DEFAULT_MESSAGE;
        return new GatewayError({ message });
    }

    /**
     * Turns the error of a failed `@webiny/sdk` call into a `GatewayError`, for gateways whose
     * source is the SDK.
     *
     * The SDK wraps an error the API answered with as `API_ERROR` and keeps the API's own code in
     * `data.code`. That is the code callers recognize with `error.is(code)`, so it becomes the
     * gateway error's code. Any other SDK failure (HTTP, network, input validation) keeps the
     * SDK's own code, message and data.
     */
    public static fromSdkError(error: SdkErrorLike): GatewayError {
        const data = isRecord(error.data) ? error.data : undefined;

        if (error.code === "API_ERROR") {
            return new GatewayError({
                code: typeof data?.code === "string" ? data.code : undefined,
                message: error.message
            });
        }

        return new GatewayError({ code: error.code, message: error.message, data });
    }
}

/** The shape of a `@webiny/sdk` error (`ApiError`, `HttpError`, `NetworkError`, …). */
export interface SdkErrorLike {
    code: string;
    message: string;
    data?: unknown;
}

function fromThrownObject(source: ThrownObject): GatewayError {
    const input: GatewayErrorInput = { message: DEFAULT_MESSAGE };
    if (typeof source.message === "string" && source.message) {
        input.message = source.message;
    }
    if (typeof source.code === "string") {
        input.code = source.code;
    }
    if (isRecord(source.data)) {
        input.data = source.data;
    }
    if (typeof source.stack === "string") {
        input.stack = source.stack;
    }
    return new GatewayError(input);
}

function isRecord(value: unknown): value is Record<string, any> {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
