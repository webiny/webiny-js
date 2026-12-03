import { BaseError } from "@webiny/feature/admin";

/*
 * Role errors, with the same codes and data as api-core's role errors. An error the API returns
 * arrives as a `GatewayError` with one of these codes: the classes describe its type, and
 * `error.is(code)` recognizes it. The admin raises an error itself as an instance of its class.
 */

export class RoleNotFoundError extends BaseError {
    override readonly code = "ROLE_NOT_FOUND" as const;

    public constructor() {
        super({
            message: "Role was not found!"
        });
    }
}

export class RoleNotAuthorizedError extends BaseError<{ message?: string }> {
    override readonly code = "NOT_AUTHORIZED" as const;

    public constructor(data: { message?: string } = {}) {
        super({
            message: data.message || "Not authorized!",
            data
        });
    }
}

export class RoleExistsError extends BaseError<{ slug: string }> {
    override readonly code = "ROLE_EXISTS" as const;

    public constructor(slug: string) {
        super({
            message: `Role with slug "${slug}" already exists.`,
            data: { slug }
        });
    }
}

export class RoleValidationError extends BaseError<{ message: string }> {
    override readonly code = "ROLE_VALIDATION_ERROR" as const;

    public constructor(message: string) {
        super({
            message,
            data: { message }
        });
    }
}

export class CannotUpdatePluginRolesError extends BaseError {
    override readonly code = "CANNOT_UPDATE_PLUGIN_ROLES" as const;

    public constructor() {
        super({
            message: "Cannot update roles created via plugins."
        });
    }
}

export class CannotDeletePluginRolesError extends BaseError {
    override readonly code = "CANNOT_DELETE_PLUGIN_ROLES" as const;

    public constructor() {
        super({
            message: "Cannot delete roles created via plugins."
        });
    }
}

export class CannotUpdateSystemRolesError extends BaseError {
    override readonly code = "CANNOT_UPDATE_SYSTEM_ROLES" as const;

    public constructor() {
        super({
            message: "Cannot update system roles."
        });
    }
}

export class CannotDeleteSystemRolesError extends BaseError {
    override readonly code = "CANNOT_DELETE_SYSTEM_ROLES" as const;

    public constructor() {
        super({
            message: "Cannot delete system roles."
        });
    }
}

export class RoleStorageError extends BaseError {
    override readonly code = "ROLE_STORAGE_ERROR" as const;

    public constructor(message: string) {
        super({
            message
        });
    }
}
