import { ReviewActor } from "~/api/domain/review/ReviewActor.js";
import type { Actor } from "~/api/domain/review/types.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { PoolGroupRecipient } from "./types.js";
import type { PoolRecipientGroup } from "./types.js";

export class NotificationRecipients {
    static forReviewChange(review: ReviewData, actor: Actor): string[] {
        const ids: string[] = [];
        for (const id of [review.createdBy.id, review.currentOwnerId]) {
            if (typeof id === "string" && id !== "" && !ids.includes(id)) {
                ids.push(id);
            }
        }

        const recipients = ids.map(id => ({ id }));
        const remaining = ReviewActor.from(actor).withoutSelf(recipients);
        return remaining.map(item => item.id);
    }

    static groupPool<T extends PoolGroupRecipient>(recipients: T[]): PoolRecipientGroup<T>[] {
        const groups = new Map<string, PoolRecipientGroup<T>>();
        for (const recipient of recipients) {
            const teamIds = [...new Set(recipient.teamIds)];
            const key = JSON.stringify([...teamIds].sort());
            const group = groups.get(key);
            if (group) {
                group.recipients.push(recipient);
                continue;
            }
            groups.set(key, { teamIds, recipients: [recipient] });
        }
        return [...groups.values()];
    }
}
