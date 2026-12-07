import { BaseError } from "webiny/api";
import {
    PUBLISH_VALIDATION_FAILED,
    type PublishIssue,
    type PublishValidationFailedData
} from "../../shared/errors.js";

/** The GraphQL resolver puts the error's `code`, `message` and `data` in the envelope as they are. */
export class PublishValidationFailedError extends BaseError<PublishValidationFailedData> {
    override readonly code = PUBLISH_VALIDATION_FAILED;

    constructor(issues: PublishIssue[]) {
        super({ message: "Publish validation failed.", data: { issues } });
    }
}

/* Scheduling a publish can now fail with this error too (see `ScheduleActionValidationDecorator`). */
declare module "webiny/api/scheduler" {
    interface IScheduleActionErrors {
        publishValidation: PublishValidationFailedError;
    }
}
