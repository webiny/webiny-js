import { BaseError } from "@webiny/feature/api";

/**
 * The target a timeline was asked for does not exist in the given model. Only ever returned to a
 * caller who may read timelines, so it discloses nothing they couldn't find out by reading the entry.
 */
export class ActivityTargetNotFoundError extends BaseError<{ targetId: string }> {
    override readonly code = "ActivityLog/Target/NotFound" as const;

    constructor(targetId: string) {
        super({
            message: `Target "${targetId}" was not found.`,
            data: { targetId }
        });
    }
}
