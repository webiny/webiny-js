import type { ReviewRepository } from "./abstractions/ReviewRepository.js";
import { Review } from "./Review.js";
import type { ReviewData } from "./types.js";
import type { ReviewListMatchParams } from "./types.js";
import type { ReviewListReadFilter } from "./types.js";

export class ReviewListQuery {
    private constructor(
        private readonly match: ReviewListMatchParams,
        private readonly readFilter: ReviewListReadFilter
    ) {}

    static from(match: ReviewListMatchParams, readFilter: ReviewListReadFilter): ReviewListQuery {
        return new ReviewListQuery(match, readFilter);
    }

    matches(review: ReviewData): boolean {
        return this.matchesList(review) && this.matchesReadFilter(review);
    }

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
                if (where.currentStepState === undefined) {
                    where.currentStepState_not = "failed";
                }
                break;
            case "failed":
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
