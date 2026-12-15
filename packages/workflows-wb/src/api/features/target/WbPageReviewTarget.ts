import { ROOT_FOLDER } from "@webiny/api-website-builder/constants.js";
import type { ReviewTarget } from "@webiny/workflows/api/features/review/ReviewTargetLoader/index.js";
import { WB_PAGE_CONTENT_TYPE_NAME, WB_PAGE_FOLDER_TYPE } from "~/api/constants.js";
import type { WbPageTargetReader } from "./WbPageTargetReader/index.js";

export class WbPageReviewTarget {
    // Title and typed `TargetContext` of a page revision.
    static fromTarget(target: WbPageTargetReader.Target): ReviewTarget {
        const { model, page } = target;
        const title = page.properties.title;
        const folderId = page.location.folderId;
        let folder: ReviewTarget["context"]["folder"] = null;
        if (folderId && folderId !== ROOT_FOLDER) {
            folder = { id: folderId, type: WB_PAGE_FOLDER_TYPE };
        }
        return {
            title,
            context: {
                folder,
                modelId: model.modelId,
                title,
                // Snapshotted for notifications: pages have one content type.
                contentTypeName: WB_PAGE_CONTENT_TYPE_NAME,
                author: { id: page.createdBy.id, displayName: page.createdBy.displayName }
            }
        };
    }
}
