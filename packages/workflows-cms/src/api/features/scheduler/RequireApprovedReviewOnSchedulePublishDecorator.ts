import { Result } from "@webiny/feature/api";
import { ScheduleActionUseCase } from "@webiny/api-scheduler/exports/api/scheduler.js";
import { ScheduledActionTypePublish } from "@webiny/api-scheduler/exports/api/scheduler.js";
import { extractModelIdFromNamespace } from "@webiny/api-headless-cms-scheduler/utils/namespace.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import type { GenericRecord } from "@webiny/api/types.js";
import { ApprovedReviewPublishRule } from "@webiny/workflows/api/features/publishRule/ApprovedReviewPublishRule/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

class RequireApprovedReviewOnSchedulePublishDecoratorImpl
    implements ScheduleActionUseCase.Interface
{
    public constructor(
        private getModel: GetModelUseCase.Interface,
        private publishRule: ApprovedReviewPublishRule.Interface,
        private decoratee: ScheduleActionUseCase.Interface
    ) {}

    public async execute<T extends GenericRecord>(params: ScheduleActionUseCase.Params) {
        if (params.actionType !== ScheduledActionTypePublish) {
            return this.decoratee.execute<T>(params);
        }
        const modelId = extractModelIdFromNamespace(params.namespace);
        if (!modelId) {
            return this.decoratee.execute<T>(params);
        }
        const model = await this.getModel.execute(modelId);
        if (model.isFail()) {
            return this.decoratee.execute<T>(params);
        }
        const namespace = CmsNamespace.forModel(model.value)?.toString();
        if (!namespace) {
            return this.decoratee.execute<T>(params);
        }

        const allowed = await this.publishRule.check({
            namespace,
            targetRevisionId: params.targetId
        });
        if (allowed.isFail()) {
            return Result.fail(allowed.error);
        }
        return this.decoratee.execute<T>(params);
    }
}

export const RequireApprovedReviewOnSchedulePublishDecorator =
    ScheduleActionUseCase.createDecorator({
        decorator: RequireApprovedReviewOnSchedulePublishDecoratorImpl,
        dependencies: [GetModelUseCase, ApprovedReviewPublishRule]
    });
