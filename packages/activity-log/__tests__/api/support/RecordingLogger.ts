import type { Logger } from "@webiny/api-core/features/logger/index.js";

export interface LoggedCall {
    level: "trace" | "debug" | "info" | "warn" | "error" | "fatal";
    context: object | string;
    message: unknown;
}

/** A logger that keeps what it was given, so a test can assert that a failure was reported. */
export class RecordingLogger implements Logger.Interface {
    readonly calls: LoggedCall[] = [];

    trace(context: object | string, message?: unknown): void {
        this.calls.push({ level: "trace", context, message });
    }

    debug(context: object | string, message?: unknown): void {
        this.calls.push({ level: "debug", context, message });
    }

    info(context: object | string, message?: unknown): void {
        this.calls.push({ level: "info", context, message });
    }

    warn(context: object | string, message?: unknown): void {
        this.calls.push({ level: "warn", context, message });
    }

    error(context: object | string, message?: unknown): void {
        this.calls.push({ level: "error", context, message });
    }

    fatal(context: object | string, message?: unknown): void {
        this.calls.push({ level: "fatal", context, message });
    }

    log(context: object | string, message?: unknown): void {
        this.info(context, message);
    }

    errors(): LoggedCall[] {
        return this.calls.filter(call => call.level === "error");
    }
}
