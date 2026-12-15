import React from "react";
import { AdminConfig } from "@webiny/app-admin";
import { ReviewForMeWidget } from "~/admin/review/presentation/reviewWidget/components/ReviewForMeWidget.js";
import { ReviewMyRequestsWidget } from "~/admin/review/presentation/reviewWidget/components/ReviewMyRequestsWidget.js";
import { ReactComponent as RateReviewIcon } from "@webiny/icons/rate_review.svg";
import { ReactComponent as SendIcon } from "@webiny/icons/send.svg";
import { ReviewWidgetPreview } from "~/admin/review/presentation/reviewWidget/components/ReviewWidgetPreview.js";
import type { ReviewWidgetRowVm } from "~/admin/review/presentation/reviewWidget/abstractions.js";

const GROUP = "Workflows";

const FOR_ME_PREVIEW_ROWS: ReviewWidgetRowVm[] = [
    {
        reviewId: "preview-1",
        title: "Spring product launch",
        stepTitle: "Legal review",
        stepColor: "#FA5723",
        contentType: "Article",
        app: "CMS",
        stateLabel: "In review",
        stateVariant: "accent-light",
        lastChange: "2 hours ago",
        contentUrl: null
    },
    {
        reviewId: "preview-2",
        title: "Pricing page update",
        stepTitle: "Editorial review",
        stepColor: "#2f80ed",
        contentType: "Page",
        app: "Website Builder",
        stateLabel: "In review",
        stateVariant: "accent-light",
        lastChange: "Yesterday",
        contentUrl: null
    }
];

const MY_REQUESTS_PREVIEW_ROWS: ReviewWidgetRowVm[] = [
    {
        reviewId: "preview-3",
        title: "Customer story: Acme",
        stepTitle: "Editorial review",
        stepColor: "#2f80ed",
        contentType: "Article",
        app: "CMS",
        stateLabel: "In review",
        stateVariant: "accent-light",
        lastChange: "3 hours ago",
        contentUrl: null
    },
    {
        reviewId: "preview-4",
        title: "Spring newsletter",
        stepTitle: "Final approval",
        stepColor: "#27ae60",
        contentType: "Newsletter",
        app: "CMS",
        stateLabel: "Approved",
        stateVariant: "success-light",
        lastChange: "2 days ago",
        contentUrl: null
    }
];

export const ReviewDashboardWidgets = () => {
    const { Widget } = AdminConfig.Dashboard;

    return (
        <AdminConfig>
            <Widget
                name="workflows.review"
                title="For me to review"
                description="Reviews waiting on you or your teams."
                group={GROUP}
                column="right"
                preview={
                    <ReviewWidgetPreview
                        title="For me to review"
                        icon={<RateReviewIcon />}
                        showSegment={true}
                        rows={FOR_ME_PREVIEW_ROWS}
                    />
                }
                element={<ReviewForMeWidget />}
            />
            <Widget
                name="workflows.requested"
                title="My requests"
                description="Reviews you requested."
                group={GROUP}
                column="right"
                preview={
                    <ReviewWidgetPreview
                        title="My requests"
                        icon={<SendIcon />}
                        showSegment={false}
                        rows={MY_REQUESTS_PREVIEW_ROWS}
                    />
                }
                element={<ReviewMyRequestsWidget />}
            />
        </AdminConfig>
    );
};
