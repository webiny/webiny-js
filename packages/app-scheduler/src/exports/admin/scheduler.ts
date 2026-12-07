// Published when the API refuses to schedule a publish or unpublish (Website Builder pages and CMS
// entries alike; `namespace` says which).
export { ScheduledActionAfterScheduleFailedEventHandler } from "~/features/scheduledActionAfterScheduleFailed/abstractions.js";
export type { ScheduledActionAfterScheduleFailedEventPayload } from "~/features/scheduledActionAfterScheduleFailed/abstractions.js";
// Scheduler use cases, for extensions that schedule actions themselves or decorate them. Each
// exports its errors interface, so an extension can add its own error class by module augmentation.
export { SchedulePublishActionUseCase } from "~/features/schedulePublishAction/abstractions.js";
export type { ISchedulePublishActionErrors } from "~/features/schedulePublishAction/abstractions.js";
export { ScheduleUnpublishActionUseCase } from "~/features/scheduleUnpublishAction/abstractions.js";
export type { IScheduleUnpublishActionErrors } from "~/features/scheduleUnpublishAction/abstractions.js";
export { GetScheduledActionUseCase } from "~/features/getScheduledAction/abstractions.js";
export type { IGetScheduledActionErrors } from "~/features/getScheduledAction/abstractions.js";
export { CancelScheduledActionUseCase } from "~/features/cancelScheduledAction/abstractions.js";
export type { ICancelScheduledActionErrors } from "~/features/cancelScheduledAction/abstractions.js";
export { ListScheduledActionsUseCase } from "~/features/listScheduledActions/abstractions.js";
export type { IListScheduledActionsErrors } from "~/features/listScheduledActions/abstractions.js";
export {
    ScheduledActionNotFoundError,
    SchedulerNotAuthorizedError,
    InvalidScheduleDateError
} from "~/domain/errors.js";
export type { SchedulerEntry } from "~/types.js";
export { ScheduleActionType } from "~/types.js";
