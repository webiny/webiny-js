import { BaseError } from "@webiny/feature/admin";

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
 * `GatewayError.DEFAULT_CODE`.
 *
 * `code` is typed `string & {}`, so in a union with domain errors their literal codes still
 * autocomplete in `error.is(...)` and `error.code === ...`.
 */
export class GatewayError extends BaseError<GatewayErrorData> {
    public static readonly DEFAULT_CODE = "Gateway/Error";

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
