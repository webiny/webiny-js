import { BaseError } from "@webiny/feature/api";
import type { PersistenceErrorSource } from "./PersistenceErrorSource.js";

export interface PersistenceErrorCause {
    code?: string;
}

export interface ErrorWithSource extends Error {
    readonly source: PersistenceErrorSource;
}

export interface PersistenceErrorData {
    cause: PersistenceErrorCause;
}

export abstract class PersistenceError extends BaseError<PersistenceErrorData> {
    declare public readonly source: PersistenceErrorSource;

    protected constructor(message: string, error: unknown, causeCode?: string) {
        const normalized: PersistenceErrorSource =
            error instanceof Error ? error : new Error(String(error));
        super({
            message,
            data: { cause: { code: causeCode ?? normalized.code } }
        });
        const source = PersistenceError.sourceOf(normalized);
        Object.defineProperty(this, "source", { value: source, enumerable: false });
    }

    static hasSource(error: unknown): error is ErrorWithSource {
        return (
            error instanceof Error && (error as Partial<ErrorWithSource>).source instanceof Error
        );
    }

    static sourceOf(error: unknown): unknown {
        if (PersistenceError.hasSource(error)) {
            return error.source;
        }
        return error;
    }
}
