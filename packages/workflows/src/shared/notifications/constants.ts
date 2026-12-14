// The websocket action of every workflow notification (R187); the event is in `data`.
export const WORKFLOWS_NOTIFICATION_WEBSOCKET_ACTION = "workflows.notification";

/*
 * The websocket action of the silent review change message (R253): ids and the namespace only,
 * no text and no toast; the kind is in `data`.
 */
export const WORKFLOWS_REVIEW_CHANGED_WEBSOCKET_ACTION = "workflows.reviewChanged";
