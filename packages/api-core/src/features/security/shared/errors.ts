import { BaseError } from "@webiny/feature/api";

type ErrorInput = {
    message?: string;
    data?: Record<string, any>;
};

export class NotAuthorizedError extends BaseError<Record<string, any> | undefined> {
    override readonly code = "Security/Identity/NotAuthorized" as const;

    constructor(input?: ErrorInput) {
        super({
            message: input?.message || "Not authorized!",
            data: input?.data
        });
    }
}
