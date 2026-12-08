import { BaseError } from "@webiny/feature/api";

export class TeamStorageError extends BaseError {
    override readonly code = "Security/Team/PersistenceError" as const;

    constructor(error: Error) {
        super({
            message: error.message
        });
    }
}

export class TeamNotFoundError extends BaseError {
    override readonly code = "Security/Team/NotFound" as const;

    constructor() {
        super({
            message: `Team was not found!`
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

type TeamExistsErrorData = {
    slug: string;
};

export class TeamExistsError extends BaseError<TeamExistsErrorData> {
    override readonly code = "Security/Team/AlreadyExists" as const;

    constructor(slug: string) {
        super({
            message: `Team with slug "${slug}" already exists.`,
            data: { slug }
        });
    }
}

export class CannotUpdatePluginTeamsError extends BaseError {
    override readonly code = "Security/Team/CannotUpdatePluginTeam" as const;

    constructor() {
        super({
            message: "Cannot update teams created via plugins."
        });
    }
}

export class CannotDeletePluginTeamsError extends BaseError {
    override readonly code = "Security/Team/CannotDeletePluginTeam" as const;

    constructor() {
        super({
            message: "Cannot delete teams created via plugins."
        });
    }
}

export class CannotUpdateSystemTeamsError extends BaseError {
    override readonly code = "Security/Team/CannotUpdateSystemTeam" as const;

    constructor() {
        super({
            message: "Cannot update system teams."
        });
    }
}

export class CannotDeleteSystemTeamsError extends BaseError {
    override readonly code = "Security/Team/CannotDeleteSystemTeam" as const;

    constructor() {
        super({
            message: "Cannot delete system teams."
        });
    }
}

type TeamValidationErrorData = {
    message: string;
};

export class TeamValidationError extends BaseError<TeamValidationErrorData> {
    override readonly code = "Security/Team/ValidationError" as const;

    constructor(message: string) {
        super({
            message,
            data: { message }
        });
    }
}
