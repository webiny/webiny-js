import { BaseError } from "@webiny/feature/admin";

/** The entry a timeline was asked for doesn't exist in its model. The same code as the API's. */
export class ActivityTargetNotFoundError extends BaseError<{ targetId: string }> {
    override readonly code = "ActivityLog/Target/NotFound" as const;

    constructor(targetId: string) {
        super({
            message: `Target "${targetId}" was not found.`,
            data: { targetId }
        });
    }
}
