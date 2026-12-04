import { BaseError } from "@webiny/feature/api";

export class NotAuthorizedError extends BaseError {
    override readonly code = "Security/Identity/NotAuthorized" as const;

    constructor(message?: string) {
        super({
            message: message || "Not authorized!"
        });
    }
}
