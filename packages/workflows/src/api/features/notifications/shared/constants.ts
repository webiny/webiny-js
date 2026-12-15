/** Recipients whose websocket send runs at the same time, in plain batches (R197). */
export const NOTIFICATION_SEND_CONCURRENCY = 10;

/** The most recipients in one e-mail's `bcc` (R193). */
export const MAIL_BCC_CHUNK_SIZE = 50;

export const REVIEW_NOTIFICATIONS_TASK_DEFINITION_ID = "workflowsReviewNotifications";

export const REVIEW_NOTIFICATIONS_TASK_MAX_ITERATIONS = 10;

// How long before the Lambda timeout an iteration hands the rest of its facts to the next one.
export const REVIEW_NOTIFICATIONS_TIMEOUT_MARGIN_SECONDS = 120;

export const REVIEW_NOTIFICATIONS_TIMEOUT_ERROR_CODE = "Workflows/ReviewNotifications/Timeout";

export const REVIEW_NOTIFICATIONS_TIMEOUT_ERROR_MESSAGE =
    "The review notifications did not finish in time.";
