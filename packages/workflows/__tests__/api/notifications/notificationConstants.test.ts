import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { NOTIFICATION_COMMENT_MAX_LENGTH } from "~/api/domain/notifications/constants.js";
import { MAIL_BCC_CHUNK_SIZE } from "~/api/features/notifications/shared/constants.js";
import { NOTIFICATION_SEND_CONCURRENCY } from "~/api/features/notifications/shared/constants.js";
import { WORKFLOWS_NOTIFICATION_WEBSOCKET_ACTION } from "~/shared/notifications/constants.js";
import { WORKFLOWS_REVIEW_CHANGED_WEBSOCKET_ACTION } from "~/shared/notifications/constants.js";

describe("notification constants", () => {
    it("holds the values the contract names", () => {
        expect(WORKFLOWS_NOTIFICATION_WEBSOCKET_ACTION).toBe("workflows.notification");
        expect(WORKFLOWS_REVIEW_CHANGED_WEBSOCKET_ACTION).toBe("workflows.reviewChanged");
        expect(NOTIFICATION_SEND_CONCURRENCY).toBe(10);
        expect(NOTIFICATION_COMMENT_MAX_LENGTH).toBe(300);
        expect(MAIL_BCC_CHUNK_SIZE).toBe(50);
    });
});
