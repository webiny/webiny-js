import type { Container } from "@webiny/di";
import { InputDispatcher } from "@webiny/api-kernel-core";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { DELETE_TEMPORARY_UPLOADS_EVENT_IDENTIFIER } from "@webiny/api-file-manager-standalone";
import type { IDeleteTemporaryUploadsEvent } from "@webiny/api-file-manager-standalone";

// Every 6 hours. The task only deletes days more than 7 days ago, so running it more often is harmless.
const DELETE_TEMPORARY_UPLOADS_INTERVAL_MS = 6 * 60 * 60 * 1000;

// Shortly after boot, so the first run doesn't compete with startup.
const FIRST_RUN_DELAY_MS = 5000;

/**
 * Deletes old temporary uploads on a timer by dispatching a `DeleteTemporaryUploadsEvent`. The
 * standalone counterpart of the EventBridge rule that does it on AWS.
 */
export function startFileManagerServer(rootContainer: Container): void {
    const dispatcher = rootContainer.resolve(InputDispatcher);
    const logger = rootContainer.resolve(Logger);
    const event: IDeleteTemporaryUploadsEvent = {
        [DELETE_TEMPORARY_UPLOADS_EVENT_IDENTIFIER]: true
    };

    const trigger = async () => {
        try {
            await dispatcher.dispatch(event);
        } catch (err) {
            logger.error(
                { error: err },
                "[file-manager] failed to start deleting the temporary uploads"
            );
        }
    };

    setTimeout(trigger, FIRST_RUN_DELAY_MS);
    setInterval(trigger, DELETE_TEMPORARY_UPLOADS_INTERVAL_MS);
}
