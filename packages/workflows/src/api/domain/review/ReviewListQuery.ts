import type { ReviewRepository } from "./abstractions/ReviewRepository.js";
import { Review } from "./Review.js";
import type { ReviewData, ReviewListMatchParams, ReviewListReadFilter } from "./types.js";

export class ReviewListQuery {
    private constructor(
        private readonly match: ReviewListMatchParams,
        private readonly readFilter: ReviewListReadFilter
    ) {}

    static from(match: ReviewListMatchParams, readFilter: ReviewListReadFilter): ReviewListQuery {
        return new ReviewListQuery(match, readFilter);
    }

    // Whether a review belongs to the list for the viewer: active, in a listed namespace, matching
    // the title words, the scope and the state, and readable by the viewer. Run on the
    // primary-storage row of every listed hit: the storage pre-filter can be stale or, on a
    // storage that cannot express a condition, missing.
    matches(review: ReviewData): boolean {
        return this.matchesList(review) && this.matchesReadFilter(review);
    }

    // The storage pre-filter of the list with the viewer's read filter: the scope and the state,
    // ANDed. The same conditions run again in code on the primary row, so this only narrows what
    // is examined.
    where(): ReviewRepository.ListWhere {
        const params = this.match;
        const read = this.readFilter;
        const where: ReviewRepository.ListWhere = {
            read: {
                models: [...read.models],
                ownOnlyModels: [...read.ownOnlyModels],
                authorId: read.authorId,
                deniedFolderIds: [...read.deniedFolderIds]
            },
            // Lists return active reviews only. The app wrappers load folder rules only for the
            // models with active reviews (`ReviewRepository.listReviewedModels`); if a list ever
            // returns inactive reviews, that model set must include them too.
            isActive: true
        };
        const titleContains = params.where.titleContains?.trim();
        if (titleContains) {
            where.title_contains = titleContains;
        }

        const state = params.where.state ?? "all";
        switch (params.scope) {
            case "assignedToMe":
                if (state === "inReview" || state === "failed") {
                    where.currentOwnerId = params.viewerUserId;
                } else {
                    // Finished reviews of any step the viewer owned; the current owner is one of
                    // the step owners, so this covers the open ones too.
                    where.stepOwnerId = params.viewerUserId;
                }
                break;
            case "pool":
                where.currentStepState = "awaiting";
                where.currentCandidateTeamIds_in = [...params.viewerTeamIds];
                where.requesterId_not = params.viewerUserId;
                break;
            case "teamInReview":
                where.hasCurrentOwner = true;
                where.currentOwnerId_not = params.viewerUserId;
                where.currentCandidateTeamIds_in = [...params.viewerTeamIds];
                break;
            case "myRequests":
                where.requesterId = params.viewerUserId;
                break;
            case "all":
                // Everyone but `reassign` holders sees only the reviews that involve them.
                if (!params.viewerCanReassign) {
                    where.involvedUser = {
                        userId: params.viewerUserId,
                        teamIds: [...params.viewerTeamIds]
                    };
                }
                break;
        }

        switch (state) {
            case "all":
                break;
            case "inReview":
                where.state = "inProgress";
                // The pool's `awaiting` already rules a failed step out.
                if (where.currentStepState === undefined) {
                    where.currentStepState_not = "failed";
                }
                break;
            case "failed":
                // Empty-by-definition pairs (pool x failed) never get here (`ReviewListFilter.isEmpty()`).
                where.state = "inProgress";
                where.currentStepState = "failed";
                break;
            case "approved":
                where.state = "approved";
                break;
            case "rejected":
                where.state = "rejected";
                break;
            case "overridden":
                where.state = "overridden";
                break;
        }
        return where;
    }

    private matchesList(review: ReviewData): boolean {
        const params = this.match;
        if (!review.isActive || !params.models.includes(review.model)) {
            return false;
        }
        // Storage `title_contains` matches each word anywhere (case-insensitive), so code does too.
        const titleWords = (params.where.titleContains ?? "")
            .toLowerCase()
            .split(/\s+/)
            .filter(Boolean);
        const title = review.title.toLowerCase();
        if (titleWords.length && !titleWords.every(word => title.includes(word))) {
            return false;
        }
        return this.matchesScope(review) && this.matchesState(review);
    }

    private matchesScope(review: ReviewData): boolean {
        const params = this.match;
        switch (params.scope) {
            case "assignedToMe":
                if (review.currentOwnerId === params.viewerUserId) {
                    return true;
                }
                // A finished review stays with everyone who owned one of its steps.
                return (
                    (review.state === "approved" ||
                        review.state === "rejected" ||
                        review.state === "overridden") &&
                    Review.fromData(review).hasStepOwnedBy(params.viewerUserId)
                );
            case "pool":
                return (
                    review.currentStepState === "awaiting" &&
                    this.sharesTeam(review) &&
                    review.createdBy.id !== params.viewerUserId
                );
            case "teamInReview":
                return (
                    review.currentOwnerId !== null &&
                    review.currentOwnerId !== params.viewerUserId &&
                    this.sharesTeam(review)
                );
            case "myRequests":
                return review.createdBy.id === params.viewerUserId;
            case "all":
                if (params.viewerCanReassign) {
                    return true;
                }
                // Everyone else: the reviews that involve the viewer.
                return (
                    review.createdBy.id === params.viewerUserId ||
                    this.sharesTeam(review) ||
                    review.currentOwnerId === params.viewerUserId ||
                    Review.fromData(review).hasStepOwnedBy(params.viewerUserId)
                );
        }
    }

    private matchesState(review: ReviewData): boolean {
        const state = this.match.where.state ?? "all";
        switch (state) {
            case "all":
                return true;
            case "inReview":
                return review.state === "inProgress" && review.currentStepState !== "failed";
            case "failed":
                return review.state === "inProgress" && review.currentStepState === "failed";
            case "approved":
                return review.state === "approved";
            case "rejected":
                return review.state === "rejected";
            case "overridden":
                return review.state === "overridden";
        }
    }

    private matchesReadFilter(review: ReviewData): boolean {
        const filter = this.readFilter;
        // The target's folder: captured when the review was requested and kept in sync on the
        // active reviews when the target moves or an update changes its folder. A cancelled
        // review keeps the folder it had when it was cancelled; opening a review checks read
        // access to the target as it is now.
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
    }

    private sharesTeam(review: ReviewData): boolean {
        return review.currentCandidateTeamIds.some(teamId =>
            this.match.viewerTeamIds.includes(teamId)
        );
    }
}
