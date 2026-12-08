import { Result } from "webiny/api";
import { ScheduleActionUseCase, ScheduledActionTypePublish } from "webiny/api/scheduler";
import { GetPageByIdUseCase } from "webiny/api/website-builder/page";
import { PublishValidationFailedError } from "../../domain/errors.js";
import { PublishValidator } from "./abstractions.js";

const WB_PAGE_NAMESPACE = "WebsiteBuilder/Type/page";

/**
 * Refuses to schedule a publish of a page that would fail validation, so the problem shows up when
 * the publish is scheduled rather than when it later runs with no one watching.
 */
class ScheduleActionValidationDecoratorImpl implements ScheduleActionUseCase.Interface {
    constructor(
        private validator: PublishValidator.Interface,
        private getPageById: GetPageByIdUseCase.Interface,
        private decoratee: ScheduleActionUseCase.Interface
    ) {}

    async execute(params: ScheduleActionUseCase.Params) {
        if (
            params.namespace === WB_PAGE_NAMESPACE &&
            params.actionType === ScheduledActionTypePublish
        ) {
            const page = await this.getPageById.execute(params.targetId);
            const issues = page.isOk() ? this.validator.validate(page.value) : [];
            if (issues.length > 0) {
                // The GraphQL resolver puts the error's code, message and data in the envelope.
                return Result.fail(new PublishValidationFailedError(issues));
            }
        }

        return this.decoratee.execute(params);
    }
}

export const ScheduleActionValidationDecorator = ScheduleActionUseCase.createDecorator({
    decorator: ScheduleActionValidationDecoratorImpl,
    dependencies: [PublishValidator, GetPageByIdUseCase]
});
