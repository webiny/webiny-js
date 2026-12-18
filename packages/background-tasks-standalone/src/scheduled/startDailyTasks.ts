import type { Container } from "@webiny/di";
import { InputDispatcher } from "@webiny/api-kernel-core";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { DAILY_TASKS_EVENT_IDENTIFIER } from "./DailyTasksInputType.js";
import type { IDailyTasksEvent } from "./DailyTasksInputType.js";

// Every 6 hours. A daily task must be safe to run more often, so this does not need to be exact.
const DAILY_TASKS_INTERVAL_MS = 6 * 60 * 60 * 1000;

// Shortly after boot, so the first run doesn't compete with startup.
const FIRST_RUN_DELAY_MS = 5000;

/**
 * Starts the tasks with `schedule: "daily"` shortly after boot, then every 6 hours, by dispatching
 * a `DailyTasksEvent`. The standalone counterpart of the daily EventBridge rule on AWS.
 *
 * Returns a function that stops the timers, for when the process is shutting down.
 */
export function startDailyTasks(rootContainer: Container): () => void {
    const dispatcher = rootContainer.resolve(InputDispatcher);
    const logger = rootContainer.resolve(Logger);
    const event: IDailyTasksEvent = { [DAILY_TASKS_EVENT_IDENTIFIER]: true };

    const trigger = async () => {
        try {
            await dispatcher.dispatch(event);
        } catch (error) {
            logger.error({ error }, "[background-tasks] failed to start the daily tasks");
        }
    };

    const firstRun = setTimeout(trigger, FIRST_RUN_DELAY_MS);
    const everySixHours = setInterval(trigger, DAILY_TASKS_INTERVAL_MS);

    return () => {
        clearTimeout(firstRun);
        clearInterval(everySixHours);
    };
}
