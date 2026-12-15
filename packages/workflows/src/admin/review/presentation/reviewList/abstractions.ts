import type React from "react";
import { createAbstraction } from "@webiny/feature/admin";
import type { ReviewContentRef } from "~/admin/review/content/IReviewContentAdapter.js";
import type { ReviewActionKind } from "~/admin/review/presentation/actionDialog/ReviewActionKind.js";
import type { TargetReviewActionVm } from "~/admin/review/presentation/targetReview/abstractions.js";
import type { TargetReviewTagVariant } from "~/admin/review/presentation/targetReview/abstractions.js";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import type { ReviewListScope } from "~/shared/review/ReviewListScope.js";
import type { ReviewListSort } from "~/shared/review/ReviewListSort.js";
import type { ReviewListState } from "~/shared/review/ReviewListState.js";

export interface IReviewRowBinding {
    getContentUrl(ref: ReviewContentRef): string;
    getContentTypeLabel(contentTypeId: string): string | null;
    renderContentTypeIcon(contentTypeId: string): React.ReactNode;
}

export interface IReviewRowProvider {
    getBinding(namespace: string): IReviewRowBinding | null;
}

export interface ReviewListScopeVm {
    value: ReviewListScope;
    label: string;
}

export interface ReviewListStateVm {
    value: ReviewListState;
    label: string;
    disabled: boolean;
    disabledReason: string | null;
}

export type ReviewListSortField = "title" | "lastChangedOn";

export type ReviewListStatus = "loading" | "ready" | "failed";

export type ReviewListDialogKind = "details" | ReviewActionKind;

export interface ReviewListInitParams {
    app: WorkflowAppKind;
    namespaces: string[];
    rowProvider: IReviewRowProvider;
    initialScope: ReviewListScope | null;
    initialState: ReviewListState | null;
    showContentType: boolean;
    fixedContentTypeId: string | null;
}

export interface ReviewListRouteParams {
    scope: ReviewListScope | null;
    state: ReviewListState | null;
}

export interface ReviewListRowVm {
    reviewId: string;
    namespace: string;
    title: string;
    reviewStateLabel: string;
    stepTitle: string | null;
    stepColor: string | null;
    stepStateLabel: string | null;
    stepStateVariant: TargetReviewTagVariant;
    ownerLabel: string | null;
    requesterName: string;
    lastChange: string;
    contentTypeLabel: string | null;
    contentTypeIcon: React.ReactNode;
    contentTypeApp: string;
    contentUrl: string | null;
    highlighted: boolean;
    actions: TargetReviewActionVm[];
}

export interface ReviewListEmptyVm {
    title: string;
    description: string;
}

export interface ReviewListDialogVm {
    kind: ReviewListDialogKind;
    namespace: string;
    reviewId: string;
    stepId: string | null;
}

export interface IReviewListViewModel {
    scope: ReviewListScope;
    scopes: ReviewListScopeVm[];
    state: ReviewListState;
    states: ReviewListStateVm[];
    rows: ReviewListRowVm[];
    status: ReviewListStatus;
    loadingMore: boolean;
    hasMore: boolean;
    sort: ReviewListSort;
    search: string;
    searchDraft: string;
    contentTypeId: string | null;
    notice: string | null;
    error: string | null;
    empty: ReviewListEmptyVm | null;
    isFiltered: boolean;
    dialog: ReviewListDialogVm | null;
}

export interface IReviewListPresenter {
    readonly vm: IReviewListViewModel;
    init(params: ReviewListInitParams): Promise<void>;
    applyRoute(params: ReviewListRouteParams): Promise<void>;
    setScope(scope: ReviewListScope): Promise<void>;
    setState(state: ReviewListState): Promise<void>;
    setSearchDraft(search: string): void;
    setSearch(search: string): Promise<void>;
    setContentType(contentTypeId: string | null): Promise<void>;
    toggleSort(field: ReviewListSortField): Promise<void>;
    loadMore(): Promise<void>;
    refresh(): Promise<void>;
    reload(): Promise<void>;
    showNewReviews(): Promise<void>;
    clearFilters(): Promise<void>;
    openRowAction(
        reviewId: string,
        kind: TargetReviewActionVm["kind"],
        stepId: string | null
    ): void;
    openDetails(reviewId: string): void;
    closeDialog(): void;
    actionDone(): void;
    dispose(): void;
}

export const ReviewListPresenter = createAbstraction<IReviewListPresenter>(
    "Workflows/ReviewListPresenter"
);

export namespace ReviewListPresenter {
    export type Interface = IReviewListPresenter;
    export type ViewModel = IReviewListViewModel;
}
