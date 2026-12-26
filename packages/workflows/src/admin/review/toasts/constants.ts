import type { NotificationPosition } from "@webiny/app-admin/features/notifications/abstractions.js";

export const REVIEW_TOAST_POSITION: NotificationPosition = "bottom-right";
export const REVIEW_TOAST_DURATION = 8000;
export const REVIEW_TOAST_LINK_LABEL = "Open Content Reviews";

export const REVIEW_TARGET_SYNC_WARNING_TITLE = "The content was not updated";
export const REVIEW_TARGET_SYNC_WARNING_DESCRIPTION =
    "The review was saved, but the content does not show it yet. Reload the content to see the change.";
