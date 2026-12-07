import { BaseError } from "webiny/admin";
import {
    PUBLISH_VALIDATION_FAILED,
    type PublishValidationFailedData
} from "../../shared/errors.js";

/** The error the API's publish validators send, declared so `error.is()` types its `data`. */
export class PublishValidationFailedError extends BaseError<PublishValidationFailedData> {
    override readonly code = PUBLISH_VALIDATION_FAILED;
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
