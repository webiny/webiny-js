import { BaseError } from "webiny/admin";
import {
    PUBLISH_VALIDATION_FAILED,
    type PublishIssue,
    type PublishValidationFailedData
} from "../../shared/errors.js";

/** The error the API's publish validators send, declared so `error.is()` types its `data`. */
export class PublishValidationFailedError extends BaseError<PublishValidationFailedData> {
    override readonly code = PUBLISH_VALIDATION_FAILED;

    /**
     * One line for every issue, as a toast shows them. A static, because the error that arrives
     * is a `DomainError` at runtime: `error.is()` narrows its type, not its class.
     */
    static describeIssues(issues: PublishIssue[]): string {
        return issues.map(issue => `${issue.title}: ${issue.details.join(" ")}`).join(" | ");
    }
}

declare module "webiny/admin/website-builder/pages" {
    interface IPublishPageErrors {
        publishValidation: PublishValidationFailedError;
    }
}

declare module "webiny/admin/scheduler" {
    interface ISchedulePublishActionErrors {
        publishValidation: PublishValidationFailedError;
    }
}
