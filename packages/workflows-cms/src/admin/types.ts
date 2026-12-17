import type { CmsContentEntry } from "@webiny/app-headless-cms-common/types/index.js";
import type { SystemWorkflowValue } from "@webiny/workflows/admin/review/domain/types.js";

export interface ICmsEntrySystemWithReview {
    workflow?: SystemWorkflowValue | null;
}

type CmsEntryMeta = CmsContentEntry["meta"];

export interface ICmsEntryMetaWithReview extends CmsEntryMeta {
    system?: ICmsEntrySystemWithReview | null;
}
