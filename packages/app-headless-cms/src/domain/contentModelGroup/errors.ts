import { BaseError } from "@webiny/feature/admin";

/*
 * Content model group errors, with the same codes as api-headless-cms's group errors. An error the
 * API returns arrives as a `GatewayError` with one of these codes: the classes describe its type,
 * and `error.is(code)` recognizes it. The admin raises an error itself as an instance of its class.
 */

export class GroupNotFoundError extends BaseError {
    override readonly code = "Cms/ModelGroup/NotFound" as const;

    public constructor(groupId?: string) {
        super({
            message: groupId ? `Group "${groupId}" was not found!` : `Group was not found!`
        });
    }
}

export class GroupNotAuthorizedError extends BaseError {
    override readonly code = "Cms/ModelGroup/NotAuthorized" as const;

    public constructor(message?: string) {
        super({
            message: message || "Not allowed to access content model groups."
        });
    }
}

export class GroupSlugTakenError extends BaseError {
    override readonly code = "Cms/ModelGroup/SlugTaken" as const;

    public constructor(slug: string) {
        super({
            message: `Group with the slug "${slug}" already exists.`
        });
    }
}

/** One value the API rejected, keyed by its path in `GroupValidationError`'s `invalidFields`. */
export interface GroupInvalidField {
    code: string;
    message: string;
    data: Record<string, any> | null;
}

export class GroupValidationError extends BaseError<{
    invalidFields: Record<string, GroupInvalidField>;
}> {
    override readonly code = "Cms/ModelGroup/ValidationFailed" as const;

    public constructor(message: string, invalidFields: Record<string, GroupInvalidField>) {
        super({ message, data: { invalidFields } });
    }
}

export class GroupCannotUpdateCodeDefinedError extends BaseError {
    override readonly code = "Cms/ModelGroup/CannotUpdateCodeGroup" as const;

    public constructor(groupId: string) {
        super({
            message: `Cannot update code-defined group "${groupId}"`
        });
    }
}

export class GroupCannotDeleteCodeDefinedError extends BaseError {
    override readonly code = "Cms/ModelGroup/CannotDeleteCodeGroup" as const;

    public constructor(groupId: string) {
        super({
            message: `Cannot delete code-defined group "${groupId}"`
        });
    }
}

export class GroupHasModelsError extends BaseError {
    override readonly code = "Cms/ModelGroup/HasModels" as const;

    public constructor() {
        super({
            message: `Cannot delete this group because there are models that belong to it.`
        });
    }
}

export class GroupPersistenceError extends BaseError {
    override readonly code = "Cms/ModelGroup/PersistenceError" as const;

    public constructor(message: string) {
        super({
            message
        });
    }
}
