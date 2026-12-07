import React from "react";
import { Admin, Api } from "webiny/extensions";

/**
 * Publish validation with structured errors, end to end.
 *
 * API: a `PublishValidator` service judges the page. A `PageBeforePublishEventHandler` rejects
 * publishing a page whose title contains "Not ready" with `PUBLISH_VALIDATION_FAILED` and every
 * issue in `data.issues`; a `ScheduleActionUseCase` decorator refuses to schedule a publish of such
 * a page the same way.
 *
 * Admin: `PageAfterPublishFailedEvent` and `ScheduledActionAfterScheduleFailedEvent` handlers receive
 * the page id and the API's error (narrowed with `error.is("PUBLISH_VALIDATION_FAILED")`), and show
 * what they got next to Webiny's own toast. Bulk publishing does not call them.
 *
 * `shared/errors.ts` holds the error code and `data` shape both sides agree on.
 */
export const PublishValidationExtension = () => {
    return (
        <>
            <Api.Extension
                src={"@/extensions/publishValidation/api/features/publishValidation/feature.ts"}
            />
            <Admin.Extension src={"@/extensions/publishValidation/admin/Extension.tsx"} />
        </>
    );
};
