import { BaseError } from "@webiny/feature/admin";

/*
 * Content model errors, with the same codes as api-headless-cms's model errors. An error the API
 * returns arrives as a `GatewayError` with one of these codes: the classes describe its type, and
 * `error.is(code)` recognizes it. The admin raises an error itself as an instance of its class.
 */

export class ModelNotFoundError extends BaseError {
    override readonly code = "Cms/Model/NotFound" as const;

    public constructor(modelId?: string) {
        super({
            message: modelId ? `Model "${modelId}" was not found!` : `Model was not found!`
        });
    }
}

export class ModelNotAuthorizedError extends BaseError {
    override readonly code = "Cms/Model/NotAuthorized" as const;

    public constructor(message?: string) {
        super({
            message: message || `Not allowed to access content models.`
        });
    }
}

export class ModelAlreadyExistsError extends BaseError<{ modelId: string }> {
    override readonly code = "Cms/Model/AlreadyExists" as const;

    public constructor(modelId: string) {
        super({
            message: `Model "${modelId}" already exists!`,
            data: { modelId }
        });
    }
}

/**
 * One value the API rejected, keyed by its path in `ModelValidationError`'s `invalidFields`
 * (for example `singularApiName`, or `fields.2.fieldId`).
 */
export interface ModelInvalidField {
    code: string;
    message: string;
    data: Record<string, any> | null;
}

export interface ModelValidationErrorData {
    invalidFields?: Record<string, ModelInvalidField>;
}

/**
 * The API rejected the model's values. `data.invalidFields` lists what was rejected when the API
 * names the values (it doesn't for every validation error).
 */
export class ModelValidationError extends BaseError<ModelValidationErrorData | undefined> {
    override readonly code = "Cms/Model/ValidationError" as const;

    public constructor(message: string, data?: ModelValidationErrorData) {
        super({
            message,
            data
        });
    }
}

export class ModelSlugTakenError extends BaseError {
    override readonly code = "Cms/Model/SlugTaken" as const;

    public constructor(slug: string) {
        super({
            message: `Model slug/API name "${slug}" is already taken.`
        });
    }
}

export class ModelCannotUpdateCodeModelError extends BaseError<{ modelId: string }> {
    override readonly code = "Cms/Model/CannotUpdateCodeModel" as const;

    public constructor(modelId: string) {
        super({
            message: `Cannot update model "${modelId}" defined via code.`,
            data: { modelId }
        });
    }
}

export class ModelCannotDeleteCodeModelError extends BaseError<{ modelId: string }> {
    override readonly code = "Cms/Model/CannotDeleteCodeModel" as const;

    public constructor(modelId: string) {
        super({
            message: `Cannot delete model "${modelId}" defined via code.`,
            data: { modelId }
        });
    }
}

export class ModelCannotDeleteHasEntriesError extends BaseError {
    override readonly code = "Cms/Model/CannotDeleteHasEntries" as const;

    public constructor(modelId: string) {
        super({
            message: `Cannot delete content model "${modelId}" because there are existing entries.`
        });
    }
}

export class ModelCannotDeleteHasEntriesInTrashError extends BaseError {
    override readonly code = "Cms/Model/CannotDeleteHasEntriesInTrash" as const;

    public constructor(modelId: string) {
        super({
            message: `Cannot delete content model "${modelId}" because there are existing entries in the trash.`
        });
    }
}

export class ModelPersistenceError extends BaseError {
    override readonly code = "Cms/Model/PersistenceError" as const;

    public constructor(message: string) {
        super({
            message
        });
    }
}

/**
 * The export answered with something that isn't the expected JSON. Admin-only: the API never
 * returns it.
 */
export class ModelExportInvalidError extends BaseError {
    override readonly code = "Cms/Model/ExportInvalid" as const;

    public constructor() {
        super({
            message: "The exported content models could not be read."
        });
    }
}

/**
 * The confirmation typed into the full-delete dialog doesn't match the model. Admin-only: the
 * dialog raises it before it calls the API.
 */
export class ModelDeleteConfirmationInvalidError extends BaseError {
    override readonly code = "Cms/Model/DeleteConfirmationInvalid" as const;

    public constructor() {
        super({
            message: "Confirmation value is not correct."
        });
    }
}
