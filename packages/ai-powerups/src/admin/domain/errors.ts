import { BaseError } from "@webiny/feature/admin";
import type { OutputErrors } from "@webiny/utils/createZodError.js";

/*
 * AI Power-Ups errors, with the same codes and data as the API's. An error the API returns arrives
 * as a `GatewayError` with one of these codes: the classes describe its type, and `error.is(code)`
 * recognizes it. The admin raises an error itself as an instance of its class.
 */

/** `~/api/features/UpdateSettings/errors.ts` */
export class SettingsValidationError extends BaseError<{ invalidFields: OutputErrors }> {
    override readonly code = "AiPowerUps/Settings/ValidationError" as const;

    constructor(invalidFields: OutputErrors) {
        super({
            message: "Validation failed.",
            data: { invalidFields }
        });
    }
}

/** The code `CmsQuery.compareEntryRevisions` answers with when the comparison fails. */
export class CompareRevisionsError extends BaseError {
    override readonly code = "COMPARE_REVISIONS_ERROR" as const;

    constructor(message = "Failed to compare revisions") {
        super({ message });
    }
}

/** `~/api/features/Capabilities/AiCapabilityNotConfiguredError.ts` */
export class AiCapabilityNotConfiguredError extends BaseError {
    override readonly code = "AI_CAPABILITY_NOT_CONFIGURED" as const;

    constructor(message: string) {
        super({ message });
    }
}

/** `~/api/features/Capabilities/AiCapabilityDisabledError.ts` */
export class AiCapabilityDisabledError extends BaseError {
    override readonly code = "AI_CAPABILITY_DISABLED" as const;

    constructor(message: string) {
        super({ message });
    }
}

/** `~/api/features/Capabilities/AiModelNotAvailableError.ts` */
export class AiModelNotAvailableError extends BaseError {
    override readonly code = "AI_MODEL_NOT_AVAILABLE" as const;

    constructor(message: string) {
        super({ message });
    }
}
