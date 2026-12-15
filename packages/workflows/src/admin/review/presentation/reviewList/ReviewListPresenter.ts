import { makeAutoObservable } from "mobx";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/abstractions.js";
import { ReviewActivity } from "~/admin/review/activity/abstractions.js";
import { ReviewListFilter } from "~/shared/review/ReviewListFilter.js";
import { REVIEW_LIST_SCOPES } from "./reviewListScopes.js";
import { REVIEW_LIST_PAGE_SIZE } from "~/admin/review/domain/constants.js";
import type { ReviewListRow } from "~/admin/review/domain/types.js";
import { ReviewListRows } from "~/admin/review/domain/ReviewListRows.js";
import { ReviewStateTag } from "~/admin/review/presentation/targetReview/ReviewStateTag.js";
import type { TargetReviewActionVm } from "~/admin/review/presentation/targetReview/abstractions.js";
import type { ReviewListPage } from "~/admin/review/domain/ReviewListPage.js";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import { WIDGET_APP_LABELS } from "~/admin/review/presentation/widgetAppLabels.js";
import { ListReviewsUseCase } from "~/admin/review/useCases/listReviews/abstractions.js";
import { ReviewListPresenter as Abstraction } from "./abstractions.js";
import type { IReviewRowProvider } from "./abstractions.js";
import type { ReviewListDialogVm } from "./abstractions.js";
import type { ReviewListEmptyVm } from "./abstractions.js";
import type { ReviewListInitParams } from "./abstractions.js";
import type { ReviewListRouteParams } from "./abstractions.js";
import type { ReviewListRowVm } from "./abstractions.js";
import type { ReviewListSortField } from "./abstractions.js";
import type { ReviewListStatus } from "./abstractions.js";
import { ReviewTime } from "~/admin/review/presentation/time/ReviewTime.js";
import { ReviewListRoute } from "~/admin/review/presentation/reviewList/ReviewListRoute.js";
import { ReviewListRowView } from "~/admin/review/presentation/reviewList/ReviewListRowView.js";
import { ReviewListStateOptions } from "~/admin/review/presentation/reviewList/ReviewListStateOptions.js";
import { ReviewListSorting } from "~/admin/review/presentation/reviewList/ReviewListSorting.js";
import type { ReviewListScope } from "~/shared/review/ReviewListScope.js";
import type { ReviewListSort } from "~/shared/review/ReviewListSort.js";
import type { ReviewListState } from "~/shared/review/ReviewListState.js";

const SEARCH_DEBOUNCE_MS = 300;

const NEW_REVIEWS_NOTICE = "New reviews are available.";
const LOAD_FAILED_MESSAGE = "The server did not respond. Try again in a moment.";

const MAX_REFRESH_LIMIT = 100;

interface ReviewListEntry {
    row: ReviewListRow;
    highlighted: boolean;
}

class ReviewListPresenterImpl implements Abstraction.Interface {
    private _scope: ReviewListScope = "assignedToMe";
    private _state: ReviewListState = "inReview";
    private _sort: ReviewListSort = "lastChangedOn_ASC";
    private _search = "";
    private _searchDraft = "";
    private _contentTypeId: string | null = null;
    private _status: ReviewListStatus = "loading";
    private _loadingMore = false;
    private _hasMore = false;
    private _cursor: string | null = null;
    private _entries: ReviewListEntry[] = [];
    private _heldIds: string[] = [];
    private _error: string | null = null;
    private _dialog: ReviewListDialogVm | null = null;
    private app: WorkflowAppKind | null = null;
    private rowProvider: IReviewRowProvider | null = null;
    private showContentType = false;
    private fixedContentTypeId: string | null = null;
    private unsubscribe: (() => void) | null = null;
    private loadToken = 0;
    private refreshingToken: number | null = null;
    private refreshQueued = false;
    private signalDuringLoad = false;
    private searchTimer: ReturnType<typeof setTimeout> | null = null;

    constructor(
        private listReviewsUseCase: ListReviewsUseCase.Interface,
        private activity: ReviewActivity.Interface,
        private identityContext: IdentityContext.Interface
    ) {
        makeAutoObservable<
            ReviewListPresenterImpl,
            | "listReviewsUseCase"
            | "activity"
            | "identityContext"
            | "app"
            | "rowProvider"
            | "showContentType"
            | "fixedContentTypeId"
            | "unsubscribe"
            | "loadToken"
            | "refreshingToken"
            | "refreshQueued"
            | "signalDuringLoad"
            | "searchTimer"
        >(this, {
            listReviewsUseCase: false,
            activity: false,
            identityContext: false,
            app: false,
            rowProvider: false,
            showContentType: false,
            fixedContentTypeId: false,
            unsubscribe: false,
            loadToken: false,
            refreshingToken: false,
            refreshQueued: false,
            signalDuringLoad: false,
            searchTimer: false
        });
    }

    get vm(): Abstraction.ViewModel {
        const now = new Date();
        const rows = this._entries.map(entry => this.toRowVm(entry, now));
        const hasFilters = this._search.trim() !== "" || this._contentTypeId !== null;
        const isFiltered = ReviewListRoute.isFiltered(hasFilters, this._state);
        const hasTeams = this.identityContext.getIdentity().teams.length > 0;

        let empty: ReviewListEmptyVm | null = null;
        if (this._status === "ready" && this._entries.length === 0 && this._heldIds.length === 0) {
            empty = ReviewListStateOptions.emptyState({
                scope: this._scope,
                state: this._state,
                hasFilters,
                hasTeams,
                showContentType: this.showContentType,
                appLabel: this.app ? WIDGET_APP_LABELS[this.app] : ""
            });
        }

        let notice: string | null = null;
        if (this._heldIds.length > 0) {
            notice = NEW_REVIEWS_NOTICE;
        }

        return {
            scope: this._scope,
            scopes: REVIEW_LIST_SCOPES,
            state: this._state,
            states: ReviewListStateOptions.states(this._scope),
            rows,
            status: this._status,
            loadingMore: this._loadingMore,
            hasMore: this._hasMore,
            sort: this._sort,
            search: this._search,
            searchDraft: this._searchDraft,
            contentTypeId: this._contentTypeId,
            notice,
            error: this._error,
            empty,
            isFiltered,
            dialog: this._dialog
        };
    }

    async init(params: ReviewListInitParams): Promise<void> {
        this.dispose();
        this.app = params.app;
        this.rowProvider = params.rowProvider;
        this.showContentType = params.showContentType;
        this.fixedContentTypeId = params.fixedContentTypeId;
        const { scope, state } = ReviewListRoute.resolve({
            scope: params.initialScope,
            state: params.initialState
        });
        this._scope = scope;
        this._state = state;
        this._sort = ReviewListFilter.from(scope, state).defaultSort();
        this.unsubscribe = this.activity.subscribe(params.namespaces, () => {
            void this.refresh();
        });

        const token = this.beginLoad(false);
        const request = this.createParams(params.app, REVIEW_LIST_PAGE_SIZE, null);
        const result = await this.listReviewsUseCase.execute(request);
        if (token === this.loadToken) {
            if (result.isFail()) {
                this.applyLoadFailure();
            } else {
                this.applyFirstPage(result.value, false);
            }
        }
    }

    async applyRoute(params: ReviewListRouteParams): Promise<void> {
        const app = this.app;
        if (!app) {
            return;
        }

        const { scope, state } = ReviewListRoute.resolve(params);
        if (scope === this._scope && state === this._state) {
            return;
        }

        this._scope = scope;
        this._state = state;
        this._sort = ReviewListFilter.from(scope, state).defaultSort();

        const token = this.beginLoad(false);
        const request = this.createParams(app, REVIEW_LIST_PAGE_SIZE, null);
        const result = await this.listReviewsUseCase.execute(request);
        if (token === this.loadToken) {
            if (result.isFail()) {
                this.applyLoadFailure();
            } else {
                this.applyFirstPage(result.value, false);
            }
        }
    }

    async setScope(scope: ReviewListScope): Promise<void> {
        const app = this.app;
        if (!app) {
            return;
        }

        this._scope = scope;
        if (ReviewListFilter.from(scope, this._state).isEmpty()) {
            this._state = ReviewListRoute.defaultState(scope);
        }
        this._sort = ReviewListFilter.from(scope, this._state).defaultSort();

        const token = this.beginLoad(false);
        const request = this.createParams(app, REVIEW_LIST_PAGE_SIZE, null);
        const result = await this.listReviewsUseCase.execute(request);
        if (token === this.loadToken) {
            if (result.isFail()) {
                this.applyLoadFailure();
            } else {
                this.applyFirstPage(result.value, false);
            }
        }
    }

    setSearchDraft(search: string): void {
        this.cancelSearchTimer();
        this._searchDraft = search;
        if (search === this._search) {
            return;
        }
        this.searchTimer = setTimeout(() => {
            this.searchTimer = null;
            void this.setSearch(search);
        }, SEARCH_DEBOUNCE_MS);
    }

    async setSearch(search: string): Promise<void> {
        const app = this.app;
        if (!app || search === this._search) {
            return;
        }

        this._search = search;
        this._searchDraft = search;

        const token = this.beginLoad(false);
        const request = this.createParams(app, REVIEW_LIST_PAGE_SIZE, null);
        const result = await this.listReviewsUseCase.execute(request);
        if (token === this.loadToken) {
            if (result.isFail()) {
                this.applyLoadFailure();
            } else {
                this.applyFirstPage(result.value, false);
            }
        }
    }

    async setContentType(contentTypeId: string | null): Promise<void> {
        const app = this.app;
        if (!app) {
            return;
        }

        this._contentTypeId = contentTypeId;

        const token = this.beginLoad(false);
        const request = this.createParams(app, REVIEW_LIST_PAGE_SIZE, null);
        const result = await this.listReviewsUseCase.execute(request);
        if (token === this.loadToken) {
            if (result.isFail()) {
                this.applyLoadFailure();
            } else {
                this.applyFirstPage(result.value, false);
            }
        }
    }

    async setState(state: ReviewListState): Promise<void> {
        const app = this.app;
        if (!app || ReviewListFilter.from(this._scope, state).isEmpty()) {
            return;
        }

        this._state = state;
        this._sort = ReviewListFilter.from(this._scope, state).defaultSort();

        const token = this.beginLoad(false);
        const request = this.createParams(app, REVIEW_LIST_PAGE_SIZE, null);
        const result = await this.listReviewsUseCase.execute(request);
        if (token === this.loadToken) {
            if (result.isFail()) {
                this.applyLoadFailure();
            } else {
                this.applyFirstPage(result.value, false);
            }
        }
    }

    async toggleSort(field: ReviewListSortField): Promise<void> {
        const app = this.app;
        if (!app) {
            return;
        }

        this._sort = ReviewListSorting.toggle(this._sort, field);

        const token = this.beginLoad(false);
        const request = this.createParams(app, REVIEW_LIST_PAGE_SIZE, null);
        const result = await this.listReviewsUseCase.execute(request);
        if (token === this.loadToken) {
            if (result.isFail()) {
                this.applyLoadFailure();
            } else {
                this.applyFirstPage(result.value, false);
            }
        }
    }

    async clearFilters(): Promise<void> {
        const app = this.app;
        if (!app) {
            return;
        }

        this.cancelSearchTimer();
        this._search = "";
        this._searchDraft = "";
        this._contentTypeId = null;
        this._state = ReviewListRoute.defaultState(this._scope);
        this._sort = ReviewListFilter.from(this._scope, this._state).defaultSort();

        const token = this.beginLoad(false);
        const request = this.createParams(app, REVIEW_LIST_PAGE_SIZE, null);
        const result = await this.listReviewsUseCase.execute(request);
        if (token === this.loadToken) {
            if (result.isFail()) {
                this.applyLoadFailure();
            } else {
                this.applyFirstPage(result.value, false);
            }
        }
    }

    async reload(): Promise<void> {
        const app = this.app;
        if (!app) {
            return;
        }

        const token = this.beginLoad(false);
        const request = this.createParams(app, REVIEW_LIST_PAGE_SIZE, null);
        const result = await this.listReviewsUseCase.execute(request);
        if (token === this.loadToken) {
            if (result.isFail()) {
                this.applyLoadFailure();
            } else {
                this.applyFirstPage(result.value, false);
            }
        }
    }

    async showNewReviews(): Promise<void> {
        const app = this.app;
        if (!app) {
            return;
        }

        const token = this.beginLoad(true);
        const request = this.createParams(app, REVIEW_LIST_PAGE_SIZE, null);
        const result = await this.listReviewsUseCase.execute(request);
        if (token === this.loadToken) {
            if (result.isFail()) {
                this.applyKeepRowsFailure();
            } else {
                this.applyFirstPage(result.value, true);
            }
        }
    }

    async loadMore(): Promise<void> {
        const app = this.app;
        if (!app || !this._hasMore || this._loadingMore || this._status !== "ready") {
            return;
        }

        const token = this.loadToken;
        const request = this.createParams(app, REVIEW_LIST_PAGE_SIZE, this._cursor);
        this._loadingMore = true;

        const result = await this.listReviewsUseCase.execute(request);
        if (token === this.loadToken) {
            if (result.isFail()) {
                this.applyMoreFailure();
            } else {
                this.applyMorePage(result.value);
            }
        }
    }

    async refresh(): Promise<void> {
        const app = this.app;
        if (!app) {
            return;
        }

        if (this._status === "failed") {
            const reloadToken = this.beginLoad(false);
            const reloadRequest = this.createParams(app, REVIEW_LIST_PAGE_SIZE, null);
            const result = await this.listReviewsUseCase.execute(reloadRequest);
            if (reloadToken === this.loadToken) {
                if (result.isFail()) {
                    this.applyLoadFailure();
                } else {
                    this.applyFirstPage(result.value, false);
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
        const limit = this.getRefreshLimit();
        const request = this.createParams(app, limit, null);

        const result = await this.listReviewsUseCase.execute(request);
        if (result.isOk() && token === this.loadToken) {
            this.applyRefresh(result.value);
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

    openRowAction(
        reviewId: string,
        kind: TargetReviewActionVm["kind"],
        stepId: string | null
    ): void {
        if (kind === "request") {
            return;
        }
        const entry = this._entries.find(item => item.row.reviewId === reviewId);
        if (!entry) {
            return;
        }
        this._dialog = { kind, namespace: entry.row.namespace, reviewId, stepId };
    }

    openDetails(reviewId: string): void {
        const entry = this._entries.find(item => item.row.reviewId === reviewId);
        if (!entry) {
            return;
        }
        this._dialog = {
            kind: "details",
            namespace: entry.row.namespace,
            reviewId,
            stepId: null
        };
    }

    closeDialog(): void {
        this._dialog = null;
    }

    actionDone(): void {
        const dialog = this._dialog;
        this._dialog = null;
        if (!dialog) {
            return;
        }
        this.activity.notify({
            namespace: dialog.namespace,
            source: "own",
            reviewId: dialog.reviewId,
            targetRevisionId: null
        });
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
        this.app = null;
        this.rowProvider = null;
        this.fixedContentTypeId = null;
        this._scope = "assignedToMe";
        this._state = "inReview";
        this._sort = "lastChangedOn_ASC";
        this.cancelSearchTimer();
        this._search = "";
        this._searchDraft = "";
        this._contentTypeId = null;
        this._status = "loading";
        this._loadingMore = false;
        this._hasMore = false;
        this._cursor = null;
        this._entries = [];
        this._heldIds = [];
        this._error = null;
        this._dialog = null;
    }

    private cancelSearchTimer(): void {
        if (this.searchTimer) {
            clearTimeout(this.searchTimer);
            this.searchTimer = null;
        }
    }

    private beginLoad(keepRows: boolean): number {
        this.loadToken += 1;
        this.refreshQueued = false;
        this.signalDuringLoad = false;
        this._error = null;
        this._loadingMore = false;
        if (!keepRows) {
            this._status = "loading";
            this._entries = [];
            this._heldIds = [];
            this._hasMore = false;
            this._cursor = null;
        }
        return this.loadToken;
    }

    private applyFirstPage(listed: ReviewListPage, highlightNew: boolean): void {
        const knownIds = this._entries.map(entry => entry.row.reviewId);
        const known = new Set<string>(knownIds);
        this._entries = listed.items.map(item => {
            const row = ReviewListRows.fromReview(item);
            return { row, highlighted: highlightNew && !known.has(row.reviewId) };
        });
        this._heldIds = [];
        this._cursor = listed.meta.cursor;
        this._hasMore = listed.meta.hasMoreItems;
        this._error = null;
        this._status = "ready";
        this.consumeSignalDuringLoad();
    }

    private consumeSignalDuringLoad(): void {
        if (!this.signalDuringLoad) {
            return;
        }
        this.signalDuringLoad = false;
        void this.refresh();
    }

    private applyKeepRowsFailure(): void {
        this._error = LOAD_FAILED_MESSAGE;
    }

    private applyLoadFailure(): void {
        this.signalDuringLoad = false;
        this._entries = [];
        this._heldIds = [];
        this._hasMore = false;
        this._error = LOAD_FAILED_MESSAGE;
        this._status = "failed";
    }

    private applyMorePage(listed: ReviewListPage): void {
        const knownIds = this._entries.map(entry => entry.row.reviewId);
        const known = new Set<string>(knownIds);
        const added: ReviewListEntry[] = [];
        listed.items.forEach(item => {
            const row = ReviewListRows.fromReview(item);
            if (known.has(row.reviewId)) {
                return;
            }
            known.add(row.reviewId);
            added.push({ row, highlighted: false });
        });
        this._entries = [...this._entries, ...added];
        this._cursor = listed.meta.cursor;
        this._hasMore = listed.meta.hasMoreItems;
        this._loadingMore = false;
        this._error = null;
    }

    private applyMoreFailure(): void {
        this._loadingMore = false;
        this._error = LOAD_FAILED_MESSAGE;
    }

    private applyRefresh(listed: ReviewListPage): void {
        const incoming = listed.items.map(item => ReviewListRows.fromReview(item));
        let lastReturned: ReviewListRow | null = null;
        if (incoming.length > 0) {
            lastReturned = incoming[incoming.length - 1];
        }
        const incomingById = new Map<string, ReviewListRow>();
        incoming.forEach(row => {
            incomingById.set(row.reviewId, row);
        });

        const known = new Set<string>();
        const entries: ReviewListEntry[] = [];
        let keptBeyondWindow = false;
        this._entries.forEach(entry => {
            known.add(entry.row.reviewId);
            const updated = incomingById.get(entry.row.reviewId);
            if (updated) {
                const highlighted = ReviewListRowView.hasChanged(entry.row, updated);
                entries.push({ row: updated, highlighted });
                return;
            }

            const outsideWindow =
                listed.meta.hasMoreItems &&
                ReviewListRowView.isBeyondRefetchWindow(entry.row, lastReturned, this._sort);
            if (outsideWindow) {
                keptBeyondWindow = true;
                entries.push({ row: entry.row, highlighted: false });
                return;
            }
        });

        const fresh = incoming.filter(row => !known.has(row.reviewId));
        this._entries = entries;
        this._heldIds = fresh.map(row => row.reviewId);
        if (!keptBeyondWindow && !this._loadingMore) {
            this._cursor = listed.meta.cursor;
            this._hasMore = listed.meta.hasMoreItems;
        }
        this._error = null;
    }

    private getRefreshLimit(): number {
        const loaded = this._entries.length;
        const window = Math.max(loaded, REVIEW_LIST_PAGE_SIZE);
        return Math.min(window, MAX_REFRESH_LIMIT);
    }

    private createParams(
        app: WorkflowAppKind,
        limit: number,
        after: string | null
    ): ListReviewsUseCase.Params {
        const where: ListReviewsUseCase.Params["where"] = {};
        const search = this._search.trim();
        if (search) {
            where.titleContains = search;
        }
        const contentTypeId = this.fixedContentTypeId ?? this._contentTypeId;
        if (contentTypeId) {
            where.modelId = contentTypeId;
        }
        where.state = this._state;
        return { app, scope: this._scope, where, sort: this._sort, limit, after };
    }

    private toRowVm(entry: ReviewListEntry, now: Date): ReviewListRowVm {
        const row = entry.row;
        const resolved = ReviewListRowView.binding(this.rowProvider, row);

        let actions: TargetReviewActionVm[] = [];
        if (resolved.binding) {
            actions = ReviewListRowView.actions(row);
        }

        const stepStateTag = ReviewStateTag.forRow(row);

        return {
            reviewId: row.reviewId,
            namespace: row.namespace,
            title: row.title,
            reviewStateLabel: ReviewListRowView.stateLabel(row.reviewState),
            stepTitle: row.stepTitle,
            stepColor: row.stepColor,
            stepStateLabel: stepStateTag.label,
            stepStateVariant: stepStateTag.variant,
            ownerLabel: ReviewListRowView.ownerLabel(row.owner, row.stepTitle, row.stepState),
            requesterName: row.requester.displayName,
            lastChange: ReviewTime.lastChange(row.lastChangedOn, now),
            contentTypeLabel: resolved.contentTypeLabel,
            contentTypeIcon: resolved.contentTypeIcon,
            contentTypeApp: this.app ? WIDGET_APP_LABELS[this.app] : "",
            contentUrl: resolved.contentUrl,
            highlighted: entry.highlighted,
            actions
        };
    }
}

export const ReviewListPresenter = Abstraction.createImplementation({
    implementation: ReviewListPresenterImpl,
    dependencies: [ListReviewsUseCase, ReviewActivity, IdentityContext]
});
