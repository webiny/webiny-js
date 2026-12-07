import { BaseError } from "@webiny/feature/api";

export class RoleStorageError extends BaseError {
    override readonly code = "Security/Role/PersistenceError" as const;

    constructor(error: Error) {
        super({
            message: error.message
        });
    }
}

export class RoleNotFoundError extends BaseError {
    override readonly code = "Security/Role/NotFound" as const;

    constructor() {
        super({
            message: `Role was not found!`
        });
    }
}

type NotAuthorizedErrorData = {
    message?: string;
};

export class NotAuthorizedError extends BaseError<NotAuthorizedErrorData> {
    override readonly code = "Security/Identity/NotAuthorized" as const;

    constructor(data: NotAuthorizedErrorData = {}) {
        super({
            message: data.message || "Not authorized!",
            data
        });
    }
}

type RoleExistsErrorData = {
    slug: string;
};

export class RoleExistsError extends BaseError<RoleExistsErrorData> {
    override readonly code = "Security/Role/AlreadyExists" as const;

    constructor(slug: string) {
        super({
            message: `Role with slug "${slug}" already exists.`,
            data: { slug }
        });
    }
}

export class CannotUpdatePluginRolesError extends BaseError {
    override readonly code = "Security/Role/CannotUpdatePluginRole" as const;

    constructor() {
        super({
            message: "Cannot update roles created via plugins."
        });
    }
}

export class CannotDeletePluginRolesError extends BaseError {
    override readonly code = "Security/Role/CannotDeletePluginRole" as const;

    constructor() {
        super({
            message: "Cannot delete roles created via plugins."
        });
    }
}

export class CannotUpdateSystemRolesError extends BaseError {
    override readonly code = "Security/Role/CannotUpdateSystemRole" as const;

    constructor() {
        super({
            message: "Cannot update system roles."
        });
    }
}

export class CannotDeleteSystemRolesError extends BaseError {
    override readonly code = "Security/Role/CannotDeleteSystemRole" as const;

    constructor() {
        super({
            message: "Cannot delete system roles."
        });
    }
}

type RoleValidationErrorData = {
    message: string;
};

export class RoleValidationError extends BaseError<RoleValidationErrorData> {
    override readonly code = "Security/Role/ValidationError" as const;

    constructor(message: string) {
        super({
            message,
            data: { message }
        });
    }
}
