import { makeAutoObservable } from "mobx";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/abstractions.js";
import { ReviewActivity } from "~/admin/review/activity/abstractions.js";
import { REVIEW_WIDGET_PAGE_SIZE } from "~/admin/review/domain/constants.js";
import type { ReviewListRow } from "~/admin/review/domain/types.js";
import { ReviewListRows } from "~/admin/review/domain/ReviewListRows.js";
import { ReviewTime } from "~/admin/review/presentation/time/ReviewTime.js";
import { ReviewListRowView } from "~/admin/review/presentation/reviewList/ReviewListRowView.js";
import { ReviewStateTag } from "~/admin/review/presentation/targetReview/ReviewStateTag.js";
import type { ReviewListPage } from "~/admin/review/domain/ReviewListPage.js";
import { ReviewNamespace } from "~/admin/review/presentation/ReviewNamespace.js";
import type { ReviewsAcrossAppsScope } from "~/admin/review/domain/ReviewsAcrossAppsScope.js";
import { ListReviewsAcrossAppsUseCase } from "~/admin/review/useCases/listReviewsAcrossApps/abstractions.js";
import { ReviewWidgetSource } from "~/admin/review/widgetSource/abstractions.js";
import { CombinedReviewRowProvider } from "./CombinedReviewRowProvider.js";
import { ReviewWidgetPresenter as Abstraction } from "./abstractions.js";
import type { ReviewWidgetInitParams } from "./abstractions.js";
import type { ReviewWidgetKind } from "./abstractions.js";
import type { ReviewWidgetRowVm } from "./abstractions.js";
import type { ReviewWidgetStatus } from "./abstractions.js";
import type { ReviewWidgetTab } from "./abstractions.js";
import type { ReviewListSort } from "~/shared/review/ReviewListSort.js";
import type { ReviewListState } from "~/shared/review/ReviewListState.js";

class ReviewWidgetPresenterImpl implements Abstraction.Interface {
    private _kind: ReviewWidgetKind = "forMe";
    private _tab: ReviewWidgetTab = "assignedToMe";
    private _status: ReviewWidgetStatus = "loading";
    private _rows: ReviewListRow[] = [];
    private active = false;
    private readonly rowProvider: CombinedReviewRowProvider;
    private unsubscribe: (() => void) | null = null;
    private loadToken = 0;
    private refreshingToken: number | null = null;
    private refreshQueued = false;
    private signalDuringLoad = false;

    constructor(
        private listReviewsAcrossAppsUseCase: ListReviewsAcrossAppsUseCase.Interface,
        private activity: ReviewActivity.Interface,
        private identityContext: IdentityContext.Interface,
        private sources: ReviewWidgetSource.Interface[]
    ) {
        const rowProviders = sources.map(source => {
            return source.rowProvider;
        });
        this.rowProvider = new CombinedReviewRowProvider(rowProviders);
        makeAutoObservable<
            ReviewWidgetPresenterImpl,
            | "listReviewsAcrossAppsUseCase"
            | "activity"
            | "identityContext"
            | "sources"
            | "active"
            | "rowProvider"
            | "unsubscribe"
            | "loadToken"
            | "refreshingToken"
            | "refreshQueued"
            | "signalDuringLoad"
        >(this, {
            listReviewsAcrossAppsUseCase: false,
            activity: false,
            identityContext: false,
            sources: false,
            active: false,
            rowProvider: false,
            unsubscribe: false,
            loadToken: false,
            refreshingToken: false,
            refreshQueued: false,
            signalDuringLoad: false
        });
    }

    get vm(): Abstraction.ViewModel {
        const now = new Date();
        const rows = this._rows
            .slice(0, REVIEW_WIDGET_PAGE_SIZE)
            .map(row => this.toRowVm(row, now));

        let tab: ReviewWidgetTab | null = null;
        if (this._kind === "forMe") {
            tab = this._tab;
        }

        return {
            tab,
            rows,
            status: this._status,
            empty: this._status === "ready" && rows.length === 0,
            hasTeams: this.identityContext.getIdentity().teams.length > 0
        };
    }

    async init(params: ReviewWidgetInitParams): Promise<void> {
        this.dispose();
        this.active = true;
        this._kind = params.kind;
        this._tab = "assignedToMe";
        this.unsubscribe = this.activity.subscribeAll(() => {
            void this.refresh();
        });

        const token = this.beginLoad();
        const result = await this.listReviewsAcrossAppsUseCase.execute({
            scope: this.getScope(),
            where: { state: this.getState() },
            sort: this.getSort(),
            limit: REVIEW_WIDGET_PAGE_SIZE,
            after: null
        });
        if (token === this.loadToken) {
            if (result.isFail()) {
                this.applyFailure();
            } else {
                this.applyPage(result.value);
            }
        }
    }

    async setTab(tab: ReviewWidgetTab): Promise<void> {
        if (!this.active || this._kind !== "forMe" || tab === this._tab) {
            return;
        }

        this._tab = tab;

        const token = this.beginLoad();
        const result = await this.listReviewsAcrossAppsUseCase.execute({
            scope: this.getScope(),
            where: { state: this.getState() },
            sort: this.getSort(),
            limit: REVIEW_WIDGET_PAGE_SIZE,
            after: null
        });
        if (token === this.loadToken) {
            if (result.isFail()) {
                this.applyFailure();
            } else {
                this.applyPage(result.value);
            }
        }
    }

    async refresh(): Promise<void> {
        if (!this.active) {
            return;
        }

        if (this._status === "failed") {
            const reloadToken = this.beginLoad();
            const result = await this.listReviewsAcrossAppsUseCase.execute({
                scope: this.getScope(),
                where: { state: this.getState() },
                sort: this.getSort(),
                limit: REVIEW_WIDGET_PAGE_SIZE,
                after: null
            });
            if (reloadToken === this.loadToken) {
                if (result.isFail()) {
                    this.applyFailure();
                } else {
                    this.applyPage(result.value);
                }
            }
            return;
        }

        if (this._status === "loading") {
            this.signalDuringLoad = true;
            return;
        }
        if (this._status !== "ready") {
            return;
        }
        if (this.refreshingToken === this.loadToken) {
            this.refreshQueued = true;
            return;
        }

        const token = this.loadToken;
        this.refreshingToken = token;

        const result = await this.listReviewsAcrossAppsUseCase.execute({
            scope: this.getScope(),
            where: { state: this.getState() },
            sort: this.getSort(),
            limit: REVIEW_WIDGET_PAGE_SIZE,
            after: null
        });
        if (result.isOk() && token === this.loadToken) {
            this.applyPage(result.value);
        }

        if (token !== this.loadToken) {
            return;
        }
        this.refreshingToken = null;
        if (this.refreshQueued) {
            this.refreshQueued = false;
            await this.refresh();
        }
    }

    dispose(): void {
        if (this.unsubscribe) {
            this.unsubscribe();
            this.unsubscribe = null;
        }
        this.loadToken += 1;
        this.refreshingToken = null;
        this.refreshQueued = false;
        this.signalDuringLoad = false;
        this.active = false;
        this._kind = "forMe";
        this._tab = "assignedToMe";
        this._status = "loading";
        this._rows = [];
    }

    private beginLoad(): number {
        this.loadToken += 1;
        this.refreshQueued = false;
        this.signalDuringLoad = false;
        this._status = "loading";
        this._rows = [];
        return this.loadToken;
    }

    private applyPage(listed: ReviewListPage): void {
        this._rows = listed.items.map(item => ReviewListRows.fromReview(item));
        this._status = "ready";

        if (this.signalDuringLoad) {
            this.signalDuringLoad = false;
            void this.refresh();
        }
    }

    private applyFailure(): void {
        this.signalDuringLoad = false;
        this._rows = [];
        this._status = "failed";
    }

    private getScope(): ReviewsAcrossAppsScope {
        if (this._kind === "myRequests") {
            return "myRequests";
        }
        return this._tab;
    }

    private getState(): ReviewListState {
        if (this._kind === "myRequests") {
            return "all";
        }
        return "inReview";
    }

    private getSort(): ReviewListSort {
        if (this._kind === "myRequests") {
            return "lastChangedOn_DESC";
        }
        return "lastChangedOn_ASC";
    }

    private toRowVm(row: ReviewListRow, now: Date): ReviewWidgetRowVm {
        const resolved = ReviewListRowView.of(row).binding(this.rowProvider);

        let contentType = row.contentTypeName;
        if (!contentType) {
            contentType = resolved.contentTypeLabel || null;
        }

        const stateTag = ReviewStateTag.forRow(row);
        let stateLabel = ReviewListRowView.stateLabel(row.reviewState);
        if (stateTag.label) {
            stateLabel = stateTag.label;
        }

        const namespace = ReviewNamespace.create(row.namespace);
        const app = namespace.appLabel;

        return {
            reviewId: row.reviewId,
            title: row.title,
            stepTitle: row.stepTitle,
            stepColor: row.stepColor,
            contentType,
            app,
            stateLabel,
            stateVariant: stateTag.variant,
            lastChange: ReviewTime.parse(row.lastChangedOn).lastChange(now),
            contentUrl: resolved.contentUrl
        };
    }
}

export const ReviewWidgetPresenter = Abstraction.createImplementation({
    implementation: ReviewWidgetPresenterImpl,
    dependencies: [
        ListReviewsAcrossAppsUseCase,
        ReviewActivity,
        IdentityContext,
        [ReviewWidgetSource, { multiple: true }]
    ]
});
