import type { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import type { Actor } from "~/api/domain/review/types.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewListReadFilter } from "~/api/domain/review/types.js";
import type { ListReviewsUseCase } from "~/api/features/review/ListReviews/index.js";
import { ARTICLE_MODEL } from "./fixtures.js";
import { createRequestedReview } from "./fixtures.js";
import { expectOk } from "./fixtures.js";
import { REVIEW_TEAM_ID } from "./fixtures.js";
import { reviewer } from "./fixtures.js";
import { toSaveData } from "./fixtures.js";
import type { ReviewState } from "~/shared/review/ReviewState.js";
import type { StepState } from "~/shared/review/StepState.js";

export interface ListedReviewParams {
    id: string;
    minute: number;
    model?: string;
    title?: string;
    requester?: Actor;
    isActive?: boolean;
    state?: ReviewState;
    stepState?: StepState | null;
    ownerId?: string | null;
    stepOwnerIds?: (string | null)[];
    teamIds?: string[];
    stepType?: string | null;
    folderId?: string | null;
    authorId?: string;
}

export const listedAt = (minute: number): string => {
    return `2026-10-09T10:${String(minute).padStart(2, "0")}:00.000Z`;
};

const toStepOwner = (id: string | null | undefined): Actor | null => {
    if (!id) {
        return null;
    }
    return { type: "user", id, displayName: id };
};

export const createListedReview = (params: ListedReviewParams): ReviewData => {
    const base = toSaveData(
        createRequestedReview({
            id: params.id,
            targetRevisionId: `${params.id}#0001`,
            requester: params.requester
        })
    );
    const folder = base.targetContext.folder;
    let targetFolder = folder;
    if (params.folderId === null) {
        targetFolder = null;
    } else if (params.folderId !== undefined) {
        targetFolder = { id: params.folderId, type: folder?.type ?? "cms:article" };
    }
    const stepOwnerIds = params.stepOwnerIds ?? [params.ownerId ?? null];
    const steps = base.steps.map((step, index) => {
        return { ...step, owner: toStepOwner(stepOwnerIds[index]) };
    });
    return {
        ...base,
        steps,
        targetContext: {
            ...base.targetContext,
            folder: targetFolder,
            author: {
                ...base.targetContext.author,
                id: params.authorId ?? base.targetContext.author.id
            }
        },
        model: params.model ?? ARTICLE_MODEL,
        title: params.title ?? `Review ${params.id}`,
        isActive: params.isActive ?? true,
        state: params.state ?? "inProgress",
        currentStepState: params.stepState === undefined ? "awaiting" : params.stepState,
        currentOwnerId: params.ownerId ?? null,
        currentCandidateTeamIds: params.teamIds ?? [REVIEW_TEAM_ID],
        currentStepType: params.stepType === undefined ? "review" : params.stepType,
        lastChangedOn: listedAt(params.minute)
    };
};

export const seedListedReviews = async (
    repository: ReviewRepository.Interface,
    reviews: ListedReviewParams[]
): Promise<void> => {
    for (const params of reviews) {
        expectOk(await repository.create(createListedReview(params)));
    }
};

export const createReadFilter = (
    overrides: Partial<ReviewListReadFilter> = {}
): ReviewListReadFilter => {
    return {
        models: [ARTICLE_MODEL],
        ownOnlyModels: [],
        authorId: reviewer.id,
        deniedFolderIds: [],
        ...overrides
    };
};

export const createListInput = (
    overrides: Partial<ListReviewsUseCase.Input> = {}
): ListReviewsUseCase.Input => {
    return {
        scope: "pool",
        where: { state: "inReview" },
        viewerUserId: reviewer.id,
        viewerTeamIds: [REVIEW_TEAM_ID],
        readFilter: createReadFilter(),
        viewerCanReassign: true,
        ...overrides
    };
};

export const listedIds = (output: ListReviewsUseCase.Output): string[] => {
    return output.items.map(item => item.id);
};
