import { BaseError } from "@webiny/feature/api";
import type { PersistenceErrorSource } from "./PersistenceErrorSource.js";

/** The storage error's code only; its text stays on the server. */
export interface PersistenceErrorCause {
    code?: string;
}

// An error that keeps the raw storage error off its message and payload (R146). Server code logs
// `source`; clients only get the fixed message.
export interface ErrorWithSource extends Error {
    readonly source: PersistenceErrorSource;
}

export interface PersistenceErrorData {
    cause: PersistenceErrorCause;
}

/**
 * The base of every persistence error (R146): a fixed message for the client, the storage
 * error's code in `data`, and the raw storage error on `source` for server logs. `source` is not
 * enumerable, so serialising the error never includes it. The one place that enforces the rule,
 * so no subclass can leak the raw error by accident.
 */
export abstract class PersistenceError extends BaseError<PersistenceErrorData> {
    /** The raw storage error, for server logs only; never sent to a client. */
    declare public readonly source: PersistenceErrorSource;

    // `error` is whatever was caught. `causeCode` defaults to the caught error's own code.
    protected constructor(message: string, error: unknown, causeCode?: string) {
        const normalized: PersistenceErrorSource =
            error instanceof Error ? error : new Error(String(error));
        super({
            message,
            data: { cause: { code: causeCode ?? normalized.code } }
        });
        // A wrapped persistence error passes on its raw cause.
        const source = PersistenceError.sourceOf(normalized);
        Object.defineProperty(this, "source", { value: source, enumerable: false });
    }

    // Duck-typed so errors built in other packages are recognised.
    static hasSource(error: unknown): error is ErrorWithSource {
        return (
            error instanceof Error && (error as Partial<ErrorWithSource>).source instanceof Error
        );
    }

    // The raw error a persistence error wraps; any other value is returned as it is.
    static sourceOf(error: unknown): unknown {
        if (PersistenceError.hasSource(error)) {
            return error.source;
        }
        return error;
    }
}
