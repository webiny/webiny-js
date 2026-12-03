import { BaseError } from "@webiny/feature/admin";

/*
 * Team errors, with the same codes and data as api-core's team errors. An error the API returns
 * arrives as a `GatewayError` with one of these codes: the classes describe its type, and
 * `error.is(code)` recognizes it. The admin raises an error itself as an instance of its class.
 */

export class TeamNotFoundError extends BaseError {
    override readonly code = "TEAM_NOT_FOUND" as const;

    public constructor() {
        super({
            message: "Team was not found!"
        });
    }
}

export class TeamNotAuthorizedError extends BaseError<{ message?: string }> {
    override readonly code = "NOT_AUTHORIZED" as const;

    public constructor(data: { message?: string } = {}) {
        super({
            message: data.message || "Not authorized!",
            data
        });
    }
}

export class TeamExistsError extends BaseError<{ slug: string }> {
    override readonly code = "TEAM_EXISTS" as const;

    public constructor(slug: string) {
        super({
            message: `Team with slug "${slug}" already exists.`,
            data: { slug }
        });
    }
}

export class TeamValidationError extends BaseError<{ message: string }> {
    override readonly code = "TEAM_VALIDATION_ERROR" as const;

    public constructor(message: string) {
        super({
            message,
            data: { message }
        });
    }
}

export class CannotUpdatePluginTeamsError extends BaseError {
    override readonly code = "CANNOT_UPDATE_PLUGIN_TEAMS" as const;

    public constructor() {
        super({
            message: "Cannot update teams created via plugins."
        });
    }
}

export class CannotDeletePluginTeamsError extends BaseError {
    override readonly code = "CANNOT_DELETE_PLUGIN_TEAMS" as const;

    public constructor() {
        super({
            message: "Cannot delete teams created via plugins."
        });
    }
}

export class CannotUpdateSystemTeamsError extends BaseError {
    override readonly code = "CANNOT_UPDATE_SYSTEM_TEAMS" as const;

    public constructor() {
        super({
            message: "Cannot update system teams."
        });
    }
}

export class CannotDeleteSystemTeamsError extends BaseError {
    override readonly code = "CANNOT_DELETE_SYSTEM_TEAMS" as const;

    public constructor() {
        super({
            message: "Cannot delete system teams."
        });
    }
}

export class TeamStorageError extends BaseError {
    override readonly code = "TEAM_STORAGE_ERROR" as const;

    public constructor(message: string) {
        super({
            message
        });
    }
}
