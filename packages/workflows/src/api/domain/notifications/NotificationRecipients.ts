import { ReviewActor } from "~/api/domain/review/ReviewActor.js";
import type { Actor, ReviewData } from "~/api/domain/review/types.js";
import type { PoolGroupRecipient, PoolRecipientGroup } from "./types.js";

export class NotificationRecipients {
    // Who gets the silent `workflows.reviewChanged` message: the requester and the current owner
    // when that is a user, each once, minus the actor when the actor is a user. The actor's own
    // tab refreshes through its own action. No pool lookup. An empty or missing id is never a
    // recipient.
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

    // Groups pool recipients by their team set, so every group gets one message naming its teams.
    // The set is compared without regard to order; groups keep the order in which their first
    // recipient appears, and recipients keep their own order.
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
