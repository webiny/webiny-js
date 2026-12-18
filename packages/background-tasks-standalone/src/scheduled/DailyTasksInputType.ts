import { InputType } from "@webiny/api-kernel-core";
import { DailyTasksInputHandler } from "./DailyTasksInputHandler.js";

export const DAILY_TASKS_EVENT_IDENTIFIER = "WebinyDailyTasks";

/**
 * Asks for every task with `schedule: "daily"` to be started. The standalone server dispatches it on
 * a timer; AWS gets the same from an EventBridge rule (`WebinyDailyTasks`).
 */
export interface IDailyTasksEvent {
    [DAILY_TASKS_EVENT_IDENTIFIER]: true;
}

class DailyTasksInputTypeImpl implements InputType.Interface<IDailyTasksEvent> {
    matches(input: any): input is IDailyTasksEvent {
        return input?.[DAILY_TASKS_EVENT_IDENTIFIER] === true;
    }

    getHandlerAbstraction() {
        return DailyTasksInputHandler;
    }
}

export const DailyTasksInputType = InputType.createImplementation({
    implementation: DailyTasksInputTypeImpl,
    dependencies: []
});
