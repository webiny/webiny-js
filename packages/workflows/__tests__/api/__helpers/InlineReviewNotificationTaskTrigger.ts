import type { Container } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { ReviewNotificationTaskTrigger } from "~/api/features/notifications/ReviewNotificationTaskTrigger/index.js";
import { ReviewNotificationsTaskDefinition } from "~/api/features/notifications/ReviewNotificationsTask/index.js";
import type {
    ReviewNotificationsTaskInput,
    ReviewNotificationsTaskOutput
} from "~/api/features/notifications/ReviewNotificationsTask/index.js";
import { REVIEW_NOTIFICATIONS_TASK_DEFINITION_ID } from "~/api/features/notifications/shared/constants.js";
import { createFakeTaskController } from "./FakeTaskController.js";

export class InlineReviewNotificationTaskTrigger
    implements ReviewNotificationTaskTrigger.Interface
{
    public constructor(private container: Container) {}

    public async trigger(params: ReviewNotificationTaskTrigger.Params): Promise<void> {
        if (params.items.length === 0) {
            return;
        }
        const input: ReviewNotificationsTaskInput = JSON.parse(JSON.stringify(params));
        const definition = this.container.resolveImplementation(ReviewNotificationsTaskDefinition);
        const handler = this.container.resolveImplementation(definition.handler);
        const { controller } = createFakeTaskController<ReviewNotificationsTaskInput>({
            input,
            definitionId: REVIEW_NOTIFICATIONS_TASK_DEFINITION_ID
        });
        const identityContext = this.container.resolve(IdentityContext);
        await identityContext.withoutAuthorization(() => {
            return handler.run({ input, controller, definition });
        });
    }
}
