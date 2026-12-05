import { BaseError } from "@webiny/feature/admin";

/*
 * Experiment and variant errors, with the same codes as api-website-builder's experiment and
 * variant errors. An error the API returns arrives as a `GatewayError` with one of these codes: the
 * classes describe its type, and `error.is(code)` recognizes it. The admin raises an error itself as
 * an instance of its class.
 */

export class ExperimentNotFoundError extends BaseError<{ id: string }> {
    override readonly code = "WebsiteBuilder/Experiment/NotFound" as const;

    public constructor(id: string) {
        super({
            message: "Experiment not found!",
            data: { id }
        });
    }
}

export class ExperimentNotAuthorizedError extends BaseError {
    override readonly code = "WebsiteBuilder/Experiment/NotAuthorized" as const;

    public constructor() {
        super({ message: "Not authorized!" });
    }
}

export class ExperimentValidationError extends BaseError {
    override readonly code = "WebsiteBuilder/Experiment/ValidationError" as const;

    public constructor(message: string) {
        super({ message });
    }
}

/**
 * Starting an experiment while another one is already running on the same revision.
 */
export class ExperimentAlreadyActiveError extends BaseError<{ revisionId: string }> {
    override readonly code = "WebsiteBuilder/Experiment/AlreadyActive" as const;

    public constructor(revisionId: string) {
        super({
            message: "An experiment is already active on this revision.",
            data: { revisionId }
        });
    }
}

/**
 * There is no active (published, running) experiment for a path or revision.
 */
export class NoActiveExperimentError extends BaseError<{ reference: string }> {
    override readonly code = "WebsiteBuilder/Experiment/NoActiveExperiment" as const;

    public constructor(reference: string) {
        super({
            message: "No active experiment found.",
            data: { reference }
        });
    }
}

/**
 * The active experiment is paused (kill-switch).
 */
export class ExperimentPausedError extends BaseError<{ id: string }> {
    override readonly code = "WebsiteBuilder/Experiment/Paused" as const;

    public constructor(id: string) {
        super({
            message: "The experiment is paused.",
            data: { id }
        });
    }
}

export class VariantNotFoundError extends BaseError<{ id: string }> {
    override readonly code = "WebsiteBuilder/Variant/NotFound" as const;

    public constructor(id: string) {
        super({
            message: "Variant not found!",
            data: { id }
        });
    }
}

export class VariantNotAuthorizedError extends BaseError {
    override readonly code = "WebsiteBuilder/Variant/NotAuthorized" as const;

    public constructor() {
        super({ message: "Not authorized!" });
    }
}

export class VariantValidationError extends BaseError {
    override readonly code = "WebsiteBuilder/Variant/ValidationError" as const;

    public constructor(message: string) {
        super({ message });
    }
}
