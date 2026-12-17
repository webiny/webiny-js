import React from "react";
import { useEffect } from "react";
import { Alert } from "@webiny/admin-ui";
import { Heading } from "@webiny/admin-ui";
import { Separator } from "@webiny/admin-ui";
import { Skeleton } from "@webiny/admin-ui";
import { ReactComponent as RefreshIcon } from "@webiny/icons/refresh.svg";
import { createReactiveComponent } from "@webiny/app-admin";
import { useFeature } from "@webiny/app";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import type { IReviewContentTypeFilter } from "../IReviewContentTypeFilter.js";
import type { IReviewRowProvider } from "../abstractions.js";
import type { ReviewListRouteParams } from "../abstractions.js";
import { ReviewListPresenterFeature } from "../feature.js";
import { ReviewListDialogs } from "./ReviewListDialogs.js";
import { ReviewListEmpty } from "./ReviewListEmpty.js";
import { ReviewListNotice } from "./ReviewListNotice.js";
import { ReviewListScopeControl } from "./ReviewListScopeControl.js";
import { ReviewListStateControl } from "./ReviewListStateControl.js";
import { ReviewListTable } from "./ReviewListTable.js";
import { ReviewListToolbar } from "./ReviewListToolbar.js";
import type { ReviewListScope } from "~/shared/review/ReviewListScope.js";
import type { ReviewListState } from "~/shared/review/ReviewListState.js";

export interface ReviewListViewProps {
    app: WorkflowAppKind;
    rowProvider: IReviewRowProvider;
    namespaces: string[];
    showContentType: boolean;
    contentTypeFilter: IReviewContentTypeFilter | null;
    initialScope?: ReviewListScope | null;
    initialState?: ReviewListState | null;
    onRouteChange?: (params: ReviewListRouteParams) => void;
    fixedContentTypeId?: string | null;
    title?: string | null;
}

const SKELETON_ROWS = [0, 1, 2, 3, 4, 5];
const SKELETON_BARS = [0, 1, 2, 3];

const ReviewListSkeleton = () => {
    return (
        <div className="flex flex-col gap-md p-md">
            {SKELETON_ROWS.map(row => (
                <div
                    key={row}
                    data-testid="review-list-skeleton-row"
                    className="grid grid-cols-4 gap-md"
                >
                    {SKELETON_BARS.map(bar => (
                        <Skeleton key={bar} type="text" />
                    ))}
                </div>
            ))}
        </div>
    );
};

export const ReviewListView = createReactiveComponent((props: ReviewListViewProps) => {
    const { app, rowProvider, namespaces, showContentType, contentTypeFilter, onRouteChange } =
        props;
    const initialScope = props.initialScope ?? null;
    const initialState = props.initialState ?? null;
    const fixedContentTypeId = props.fixedContentTypeId ?? null;
    const title = props.title === undefined ? "Content Reviews" : props.title;
    const { presenter } = useFeature(ReviewListPresenterFeature);
    const namespacesKey = namespaces.join("|");

    const writeRoute = () => {
        if (!onRouteChange) {
            return;
        }
        const { scope, state } = presenter.vm;
        if (scope === initialScope && state === initialState) {
            return;
        }
        onRouteChange({ scope, state });
    };

    const writeRouteFallback = () => {
        if (initialScope === null && initialState === null) {
            return;
        }
        writeRoute();
    };

    useEffect(() => {
        void presenter.init({
            app,
            namespaces,
            rowProvider,
            initialScope,
            initialState,
            showContentType,
            fixedContentTypeId
        });
        return () => {
            presenter.dispose();
        };
    }, [presenter, app, rowProvider, namespacesKey, showContentType, fixedContentTypeId]);

    useEffect(() => {
        void presenter.applyRoute({ scope: initialScope, state: initialState });
        writeRouteFallback();
    }, [presenter, initialScope, initialState]);

    const vm = presenter.vm;

    let heading: React.ReactNode = null;
    if (title !== null) {
        heading = (
            <div className="pt-md px-lg">
                <Heading level={4} as="h1">
                    {title}
                </Heading>
            </div>
        );
    }

    let notice: React.ReactNode = null;
    if (vm.notice) {
        notice = <ReviewListNotice message={vm.notice} onShow={() => presenter.showNewReviews()} />;
    }

    let loadError: React.ReactNode = null;
    if (vm.status === "ready" && vm.error) {
        loadError = (
            <Alert type="danger" variant="subtle">
                {vm.error}
            </Alert>
        );
    }

    let notices: React.ReactNode = null;
    if (notice || loadError) {
        notices = (
            <div className="flex flex-col gap-sm px-lg pt-md">
                {notice}
                {loadError}
            </div>
        );
    }

    let body: React.ReactNode;
    if (vm.status === "loading") {
        body = <ReviewListSkeleton />;
    } else if (vm.status === "failed") {
        body = (
            <ReviewListEmpty
                title="Could not load reviews"
                description={vm.error ?? ""}
                actionLabel="Try again"
                actionIcon={<RefreshIcon />}
                onAction={() => presenter.refresh()}
            />
        );
    } else if (vm.empty) {
        let actionLabel: string | null = null;
        if (vm.isFiltered) {
            actionLabel = "Clear filters";
        }
        body = (
            <ReviewListEmpty
                title={vm.empty.title}
                description={vm.empty.description}
                actionLabel={actionLabel}
                actionVariant="primary"
                onAction={() => {
                    const pending = presenter.clearFilters();
                    writeRoute();
                    void pending;
                }}
            />
        );
    } else if (vm.rows.length > 0) {
        body = <ReviewListTable presenter={presenter} showContentType={showContentType} />;
    } else {
        body = null;
    }

    return (
        <div>
            <div className="flex flex-col gap-md">
                {heading}
                <div className={title === null ? "px-md py-sm" : "px-md pb-sm"}>
                    <ReviewListToolbar
                        presenter={presenter}
                        showContentType={showContentType}
                        contentTypeFilter={contentTypeFilter}
                    />
                </div>
            </div>
            <Separator />
            <div
                data-role="review-list-filters"
                className="bg-neutral-subtle px-lg py-sm-plus flex flex-wrap items-center justify-between gap-sm"
            >
                <ReviewListStateControl presenter={presenter} onChanged={writeRoute} />
                <ReviewListScopeControl presenter={presenter} onChanged={writeRoute} />
            </div>
            <Separator />
            {notices}
            {body}
            <ReviewListDialogs presenter={presenter} rowProvider={rowProvider} />
        </div>
    );
});
