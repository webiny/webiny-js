import type { MenuRevisionItem } from "~/admin/domain/MenuRevisionItem.js";
import { STATUS_LIGHT } from "~/admin/presentation/statusTag.js";
import { STATUS_TAGS } from "~/admin/presentation/statusTag.js";
import type { StatusTag } from "~/admin/presentation/statusTag.js";
import type { RevisionPublishAction } from "./abstractions.js";

export interface RevisionRowFlags {
    isLatest: boolean;
    isPublished: boolean;
    isCurrent: boolean;
}

const DRAFT_STATUS = "draft";

export class RevisionRowStatus {
    private constructor(
        readonly tag: StatusTag,
        readonly publishAction: RevisionPublishAction | null
    ) {}

    static from(item: MenuRevisionItem, flags: RevisionRowFlags): RevisionRowStatus {
        const wasLive = item.status !== DRAFT_STATUS;
        let tag: StatusTag = { text: "Draft", variant: STATUS_TAGS.draft.variant };
        if (flags.isPublished) {
            tag = { text: "Live", variant: STATUS_TAGS.published.variant };
        } else if (wasLive) {
            tag = { text: "Unpublished", variant: STATUS_LIGHT };
        }
        let publishAction: RevisionPublishAction | null = null;
        if (!flags.isPublished && !flags.isCurrent) {
            if (flags.isLatest) {
                publishAction = "publish";
            } else if (wasLive) {
                publishAction = "rollback";
            }
        }
        return new RevisionRowStatus(tag, publishAction);
    }
}
