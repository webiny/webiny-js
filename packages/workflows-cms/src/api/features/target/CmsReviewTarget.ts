import { getEntryTitle } from "@webiny/api-headless-cms/utils/getEntryTitle.js";
import { ROOT_FOLDER } from "@webiny/api-headless-cms/constants.js";
import type { ReviewTarget } from "@webiny/workflows/api/features/review/ReviewTargetLoader/index.js";
import { CmsFolderType } from "~/shared/CmsFolderType.js";
import type { CmsEntryTargetReader } from "./CmsEntryTargetReader/index.js";

export class CmsReviewTarget {
    // Title and typed `TargetContext` of a CMS revision.
    static fromTarget(target: CmsEntryTargetReader.Target): ReviewTarget {
        const { model, entry } = target;
        const title = getEntryTitle(model, entry);
        const folderId = entry.location?.folderId;
        let folder: ReviewTarget["context"]["folder"] = null;
        if (folderId && folderId !== ROOT_FOLDER) {
            folder = { id: folderId, type: CmsFolderType.forModel(model.modelId).toString() };
        }
        return {
            title,
            context: {
                folder,
                modelId: model.modelId,
                title,
                // Snapshotted for notifications: the model's name at request time.
                contentTypeName: model.name,
                author: { id: entry.createdBy.id, displayName: entry.createdBy.displayName }
            }
        };
    }
}
