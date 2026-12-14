import { makeAutoObservable } from "mobx";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/abstractions.js";
import { ReviewActivity } from "~/admin/review/activity/abstractions.js";
import type { ReviewListSort } from "~/admin/review/domain/ReviewListSort.js";
import type { ReviewListState } from "~/admin/review/domain/ReviewListState.js";
import { REVIEW_WIDGET_PAGE_SIZE } from "~/admin/review/domain/constants.js";
import type { ReviewListRow } from "~/admin/review/domain/types.js";
import { toReviewListRow } from "~/admin/review/domain/toReviewListRow.js";
import { formatLastChange } from "~/admin/review/presentation/reviewList/formatLastChange.js";
import { getListReviewStateLabel } from "~/admin/review/presentation/reviewList/getListReviewStateLabel.js";
import { resolveRowBinding } from "~/admin/review/presentation/reviewList/resolveRowBinding.js";
import { getRowStateTag } from "~/admin/review/presentation/targetReview/getRowStateTag.js";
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

/*
 * One dashboard widget over the reviews of every app (D1): one list call across apps, rows bound
 * by the app that claims their namespace, live updates for the namespaces every app's
 * `ReviewWidgetSource` lists. An app whose namespaces load late is followed once they
 * arrive; the rows do not wait for them.
 */
class ReviewWidgetPresenterImpl implements Abstraction.Interface {
    private _kind: ReviewWidgetKind = "forMe";
    private _tab: ReviewWidgetTab = "assignedToMe";
    private _status: ReviewWidgetStatus = "loading";
    private _rows: ReviewListRow[] = [];
    // Between `init` and `dispose`.
    private active = false;
    private readonly rowProvider: CombinedReviewRowProvider;
    // The namespaces followed so far; every source that resolves adds its own and resubscribes.
    private followed: string[] = [];
    private unsubscribe: (() => void) | null = null;
    // Every init and dispose starts a new one; a source that resolves for an older one is ignored.
    private followToken = 0;
    // A generation: every load, tab switch and dispose starts a new one, and a response of an
    // older generation is ignored. An in-flight refresh only counts for the generation it started in.
    private loadToken = 0;
    private refreshingToken: number | null = null;
    private refreshQueued = false;
    // A live signal that arrived while a load was in flight; consumed once the page applies.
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
            | "followed"
            | "unsubscribe"
            | "followToken"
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
            followed: false,
            unsubscribe: false,
            followToken: false,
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
        const followToken = this.followToken;
        for (const source of this.sources) {
            void this.follow(source, followToken);
        }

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

        // "Try again" on a failed widget: a reload with the skeleton.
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
        // A failed background refresh keeps the rows on screen; the next signal tries again.
        if (result.isOk() && token === this.loadToken) {
            this.applyPage(result.value);
        }

        // A newer generation (tab switch, reload, dispose) owns the flags now.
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
        this.followed = [];
        this.followToken += 1;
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

    // Adds the source's namespaces to the followed ones once they are listed, and resubscribes.
    private async follow(source: ReviewWidgetSource.Interface, followToken: number): Promise<void> {
        let namespaces: string[] = [];
        try {
            namespaces = await source.listNamespaces();
        } catch {
            // A source that fails to list its namespaces counts as having none.
        }
        if (followToken !== this.followToken) {
            return;
        }
        const added = namespaces.filter(namespace => !this.followed.includes(namespace));
        if (added.length === 0) {
            return;
        }
        this.followed = [...this.followed, ...added];
        if (this.unsubscribe) {
            this.unsubscribe();
        }
        this.unsubscribe = this.activity.subscribe(this.followed, () => {
            void this.refresh();
        });
    }

    // Starts a new generation and shows the skeleton.
    private beginLoad(): number {
        this.loadToken += 1;
        this.refreshQueued = false;
        this.signalDuringLoad = false;
        this._status = "loading";
        this._rows = [];
        return this.loadToken;
    }

    private applyPage(listed: ReviewListPage): void {
        this._rows = listed.items.map(item => toReviewListRow(item));
        this._status = "ready";

        // A signal that arrived during the load is answered by one refresh now that the rows exist.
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

    // For me to review lists the work in review; My requests every request, finished or not.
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
        const resolved = resolveRowBinding(this.rowProvider, row);

        // The content type the review was requested for, else the app's label for it.
        let contentType = row.contentTypeName;
        if (!contentType) {
            contentType = resolved.contentTypeLabel || null;
        }

        const stateTag = getRowStateTag(row);
        let stateLabel = getListReviewStateLabel(row.reviewState);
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
            lastChange: formatLastChange(row.lastChangedOn, now),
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
