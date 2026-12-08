import type { ReviewData, ReviewListReadFilter } from "./types.js";

/**
 * Whether a viewer may read a review in a list (Q77). Pure. The repository applies the same
 * conditions in the query; this runs again on the primary row, as every list condition does (R18).
 */
export const matchesReviewReadFilter = (
    review: ReviewData,
    filter: ReviewListReadFilter
): boolean => {
    /*
     * The target's folder: captured when the review was requested and kept in sync on the active
     * reviews when the target moves or an update changes its folder (`SyncTargetFolderUseCase`,
     * called by the app adapters). A cancelled review keeps the folder it had when it was
     * cancelled; opening a review checks read access to the target as it is now.
     */
    const folderId = review.targetContext.folder?.id;
    if (folderId && filter.deniedFolderIds.includes(folderId)) {
        return false;
    }
    if (filter.models.includes(review.model)) {
        return true;
    }
    return (
        filter.ownOnlyModels.includes(review.model) &&
        review.targetContext.author.id === filter.authorId
    );
};
