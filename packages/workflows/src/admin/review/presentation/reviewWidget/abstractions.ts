import { createAbstraction } from "@webiny/feature/admin";
import type { TargetReviewTagVariant } from "~/admin/review/presentation/targetReview/abstractions.js";

export type ReviewWidgetKind = "forMe" | "myRequests";

export type ReviewWidgetTab = "assignedToMe" | "pool";

export type ReviewWidgetStatus = "loading" | "ready" | "failed";

// The widget lists the reviews of every app (D1); each app's `ReviewWidgetSource` binds its rows.
export interface ReviewWidgetInitParams {
    kind: ReviewWidgetKind;
}

export interface ReviewWidgetRowVm {
    reviewId: string;
    title: string;
    // The current step's title and colour; both null for a row without a current step.
    stepTitle: string | null;
    stepColor: string | null;
    contentType: string | null;
    // The label of the app the review belongs to, from the namespace prefix, e.g. "CMS".
    app: string;
    stateLabel: string;
    stateVariant: TargetReviewTagVariant;
    lastChange: string;
    contentUrl: string | null;
}

export interface IReviewWidgetViewModel {
    tab: ReviewWidgetTab | null;
    rows: ReviewWidgetRowVm[];
    status: ReviewWidgetStatus;
    empty: boolean;
    hasTeams: boolean;
}

export interface IReviewWidgetPresenter {
    readonly vm: IReviewWidgetViewModel;
    init(params: ReviewWidgetInitParams): Promise<void>;
    setTab(tab: ReviewWidgetTab): Promise<void>;
    refresh(): Promise<void>;
    dispose(): void;
}

export const ReviewWidgetPresenter = createAbstraction<IReviewWidgetPresenter>(
    "Workflows/ReviewWidgetPresenter"
);

export namespace ReviewWidgetPresenter {
    export type Interface = IReviewWidgetPresenter;
    export type ViewModel = IReviewWidgetViewModel;
}
