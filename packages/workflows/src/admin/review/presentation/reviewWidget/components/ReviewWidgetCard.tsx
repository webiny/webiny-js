import React from "react";
import { useEffect } from "react";
import { Button } from "@webiny/admin-ui";
import { EmptyState } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { Widget } from "@webiny/admin-ui";
import { SegmentedControl } from "@webiny/admin-ui";
import { Skeleton } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import { useFeature } from "@webiny/app";
import { ReviewListStateOptions } from "~/admin/review/presentation/reviewList/ReviewListStateOptions.js";
import type { ReviewWidgetKind } from "../abstractions.js";
import type { ReviewWidgetTab } from "../abstractions.js";
import { ReviewWidgetPresenterFeature } from "../feature.js";
import { ReviewWidgetRow } from "./ReviewWidgetRow.js";
import type { ReviewListScope } from "~/shared/review/ReviewListScope.js";
import type { ReviewListState } from "~/shared/review/ReviewListState.js";

export interface ReviewWidgetCardProps {
    kind: ReviewWidgetKind;
    title: string;
    icon: React.ReactElement;
}

const SEGMENTS = [
    { label: "Assigned to me", value: "assignedToMe" },
    { label: "Team pool", value: "pool" }
];

const SKELETON_ROWS = [0, 1, 2];

/*
 * The shared card of both widgets: a flat, outlined admin-ui Widget with the segment in its header
 * and the rows or a state in its padded body. The widgets list every app (D1), so there is no
 * "View all": the Content Reviews lists stay per app.
 */
export const ReviewWidgetCard = createReactiveComponent((props: ReviewWidgetCardProps) => {
    const { kind, title, icon } = props;
    const { presenter } = useFeature(ReviewWidgetPresenterFeature);

    useEffect(() => {
        void presenter.init({ kind });
        return () => {
            presenter.dispose();
        };
    }, [presenter, kind]);

    const vm = presenter.vm;

    let segment: React.ReactNode = null;
    if (vm.tab) {
        const onChange = (value: string) => {
            if (value === "assignedToMe" || value === "pool") {
                const tab: ReviewWidgetTab = value;
                void presenter.setTab(tab);
            }
        };
        segment = <SegmentedControl items={SEGMENTS} value={vm.tab} onChange={onChange} />;
    }

    // The list the widget shows: the segment's queue in review, or every request.
    let scope: ReviewListScope = "myRequests";
    let state: ReviewListState = "all";
    if (vm.tab) {
        scope = vm.tab;
        state = "inReview";
    }

    let body: React.ReactNode = null;
    if (vm.status === "loading") {
        body = (
            <div data-testid="review-widget-loading" className="flex flex-col gap-md p-md">
                {SKELETON_ROWS.map(index => (
                    <Skeleton key={index} type="text" />
                ))}
            </div>
        );
    } else if (vm.status === "failed") {
        body = (
            <EmptyState
                type="table"
                size="sm"
                title="Could not load reviews."
                actions={
                    <Button
                        size="sm"
                        variant="tertiary"
                        text="Try again"
                        onClick={() => presenter.refresh()}
                    />
                }
            />
        );
    } else if (vm.empty) {
        const empty = ReviewListStateOptions.emptyState({
            scope,
            state,
            hasFilters: false,
            hasTeams: vm.hasTeams,
            showContentType: false,
            appLabel: null
        });
        body = (
            <EmptyState
                type="table"
                size="sm"
                title={empty.title}
                description={empty.description}
            />
        );
    } else {
        body = (
            <List>
                {vm.rows.map(row => (
                    <ReviewWidgetRow key={row.reviewId} row={row} />
                ))}
            </List>
        );
    }

    return (
        <div data-testid={`review-widget-${kind}`}>
            <Widget
                variant="base"
                outline
                title={title}
                icon={<Widget.Icon icon={icon} label={`${title} icon`} />}
                padding="sm"
                headerActions={segment}
            >
                <div className="flex flex-col">{body}</div>
            </Widget>
        </div>
    );
});
