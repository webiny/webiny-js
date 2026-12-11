import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { HiddenFields } from "~/admin/domain/HiddenFields.js";
import { RevisionStatuses } from "~/admin/domain/RevisionStatuses.js";
import { Timeline } from "~/admin/domain/Timeline.js";
import { TimelineFilters } from "~/admin/domain/TimelineFilters.js";
import { TimelineRecords } from "~/admin/domain/TimelineRecords.js";
import { WriteSignature } from "~/admin/domain/WriteSignature.js";
import { ListActivityRecordsUseCase } from "~/admin/features/listActivityRecords/index.js";
import { ActivityPanelPresenter as PresenterAbstraction } from "./abstractions.js";
import { TimelineToViewModelMapper } from "./TimelineToViewModelMapper.js";

type ListOutput = ListActivityRecordsUseCase.Output;

/**
 * The activity panel beside an entry form: whether it is open, and the timeline inside it.
 *
 * One presenter for both, because the toggle lives in the entry header and the panel in the form
 * content, and neither owns the other. A singleton, so `dispose()` resets everything.
 *
 * The panel is closed by default and fetches nothing until it is first opened: an entry's history
 * is the feature's most expensive read, and it waits for a deliberate click.
 */
class ActivityPanelPresenterImpl implements PresenterAbstraction.Interface {
    private static readonly TARGET_TYPE = "cms-entry";
    private static readonly PAGE_SIZE = 25;

    /**
     * How long a refresh after a save waits for the new record to become readable.
     *
     * A record is written inside the entry write, so on DynamoDB or SQL the first attempt finds it
     * and the rest never run. On DynamoDB with OpenSearch, listing reads OpenSearch, which a stream
     * feeds seconds later, so a single refetch would usually miss the record the reader just made.
     *
     * Bounded: a save that produced no record looks the same as one still in flight, so once the
     * budget is spent the timeline keeps what it has and says nothing.
     */
    private static readonly REFRESH_DELAYS_MS = [0, 400, 800, 1500, 2500];

    /**
     * How often the timeline looks again while a summary is being written. A summary lands about a
     * minute after its save, from a background job, with nothing to announce it.
     *
     * Not bounded here: the API stops reporting a record as pending once it has waited too long,
     * so the condition that starts polling is the one that stops it.
     */
    private static readonly SUMMARY_POLL_MS = 10_000;

    private opened = false;
    private mounted = false;
    private entry: PresenterAbstraction.Entry | null = null;
    /** The entry the records on screen belong to, as `modelId/entryId`. */
    private loadedKey: string | null = null;
    /** The entry as it was when the timeline last caught up with it. */
    private signature = WriteSignature.of(null);
    private records = TimelineRecords.empty();
    /** The last records read with no filter on, which the filter menus are built from. */
    private catalog = TimelineRecords.empty();
    private cursor: string | null = null;
    private hasMore = false;
    /** Whether the reader paged past the first page, which changes what a refresh may replace. */
    private paged = false;
    private loading = false;
    private loadingMore = false;
    private refreshing = false;
    private error: string | null = null;
    private filters = TimelineFilters.none();
    private filterBarOpen = false;
    /** Revisions the reader opened or closed by hand. Everything else gets the default. */
    private overrides: Record<string, boolean> = {};

    /**
     * Each read takes a ticket, and a response whose ticket is no longer the latest is dropped: a
     * filter changed mid-flight would otherwise repaint the timeline with the old filter's rows,
     * and anything the reader does cancels a refresh still waiting to retry.
     */
    private ticket = 0;
    private retryTimer: ReturnType<typeof setTimeout> | null = null;
    private pollTimer: ReturnType<typeof setTimeout> | null = null;

    constructor(private listRecords: ListActivityRecordsUseCase.Interface) {
        makeAutoObservable<
            ActivityPanelPresenterImpl,
            "listRecords" | "ticket" | "retryTimer" | "pollTimer" | "entry"
        >(this, {
            listRecords: false,
            ticket: false,
            retryTimer: false,
            pollTimer: false,
            entry: observableRef
        });
    }

    get vm(): PresenterAbstraction.ViewModel {
        const timeline = this.timeline;
        const coverage = timeline.state.coverage;
        let recordedFrom: string | null = null;

        if (coverage.kind === "partial") {
            recordedFrom = coverage.recordedFrom;
        }

        return {
            open: this.opened,
            mounted: this.mounted,
            loading: this.loading,
            loadingMore: this.loadingMore,
            refreshing: this.refreshing,
            error: this.error,
            hasMore: this.hasMore,
            status: timeline.state.status,
            headline: timeline.headline.toString(),
            recordedFrom,
            emptyFilteredHint: TimelineToViewModelMapper.emptyFilteredHint(this.filterBarOpen),
            filterBar: {
                open: this.filterBarOpen,
                count: this.filters.count()
            },
            filters: {
                revision: this.filters.revision,
                actorId: this.filters.actorId
            },
            filtersActive: timeline.filtersActive,
            actorOptions: timeline.options.actors.map(option => ({ ...option })),
            revisionOptions: timeline.options.revisions.map(option => ({ ...option })),
            groups: TimelineToViewModelMapper.toGroups(timeline, this.overrides)
        };
    }

    setEntry(entry: PresenterAbstraction.Entry): void {
        const key = `${entry.modelId}/${entry.entryId}`;
        const signature = WriteSignature.of(entry.written);
        const previousKey = this.entry ? `${this.entry.modelId}/${this.entry.entryId}` : null;

        this.entry = entry;

        if (key !== previousKey) {
            this.forgetTimeline();
            this.signature = signature;

            if (this.mounted) {
                void this.loadFirstPage();
            }
            return;
        }

        if (signature.equals(this.signature)) {
            return;
        }

        this.signature = signature;

        // Before the first load there is nothing on screen to refresh: that load reads the save.
        if (this.loadedKey === key) {
            void this.refresh();
        }
    }

    show(): void {
        this.opened = true;

        if (this.mounted) {
            return;
        }

        this.mounted = true;

        if (this.entry) {
            void this.loadFirstPage();
        }
    }

    hide(): void {
        this.opened = false;
    }

    toggle(): void {
        if (this.opened) {
            this.hide();
            return;
        }

        this.show();
    }

    toggleFilterBar(): void {
        this.filterBarOpen = !this.filterBarOpen;
    }

    setRevisionFilter(revision: string | null): void {
        const filters = this.filters.withRevision(revision);
        this.applyFilters(filters);
    }

    setActorFilter(actorId: string | null): void {
        const filters = this.filters.withActor(actorId);
        this.applyFilters(filters);
    }

    toggleRevision(revision: string): void {
        const disclosure = this.timeline.revisionDisclosure(this.overrides);
        this.overrides = disclosure.toggled(revision);
    }

    async loadMore(): Promise<void> {
        if (!this.hasMore || this.loadingMore || this.cursor === null) {
            return;
        }

        const ticket = this.nextTicket();
        this.startLoadingMore();

        const params = this.pageParams(this.cursor);
        const result = await this.listRecords.execute(params);

        if (ticket !== this.ticket) {
            return;
        }

        if (result.isFail()) {
            this.failLoading(result.error.message);
            return;
        }

        this.appendPage(result.value);
    }

    async reload(): Promise<void> {
        await this.loadFirstPage();
    }

    dispose(): void {
        this.nextTicket();
        this.opened = false;
        this.mounted = false;
        this.entry = null;
        this.signature = WriteSignature.of(null);
        this.filterBarOpen = false;
        this.forgetTimeline();
    }

    private get timeline(): Timeline {
        const hidden = HiddenFields.of(this.entry?.hiddenFieldIds ?? []);
        const records = this.records.visibleTo(hidden);
        const statuses = RevisionStatuses.of({
            currentRevision: this.entry?.revision,
            currentStatus: this.entry?.status,
            statuses: this.entry?.revisionStatuses
        });
        let catalog = this.records.items;

        if (this.filters.isActive()) {
            catalog = this.catalog.items;
        }

        return Timeline.build({
            records,
            filters: this.filters,
            hasMore: this.hasMore,
            statuses,
            catalog
        });
    }

    private applyFilters(filters: TimelineFilters): void {
        if (filters.equals(this.filters)) {
            return;
        }

        this.filters = filters;
        // A revision closed before filtering would hide what the filter matched.
        this.overrides = {};
        void this.loadFirstPage();
    }

    private async loadFirstPage(): Promise<void> {
        if (!this.entry) {
            return;
        }

        const ticket = this.nextTicket();
        const key = `${this.entry.modelId}/${this.entry.entryId}`;
        this.startLoading();

        const params = this.pageParams(null);
        const result = await this.listRecords.execute(params);

        if (ticket !== this.ticket) {
            return;
        }

        if (result.isFail()) {
            this.failLoading(result.error.message);
            return;
        }

        this.replacePage(result.value, key);
    }

    /**
     * Reads the newest page again after a save, until the save's record shows up.
     *
     * Not a reload: it leaves the rows on screen rather than showing the loading state, and it
     * never shows an error. The reader didn't ask for this read, and stale rows beat a good
     * timeline replaced by "Could not load activity" over a blip.
     *
     * With a filter on, the new record may simply not match, so there is nothing to wait for.
     */
    private async refresh(): Promise<void> {
        const ticket = this.nextTicket();
        const previousNewest = this.records.newestId();
        const expectNewRecord = !this.filters.isActive();
        this.setRefreshing(true);

        for (const delay of ActivityPanelPresenterImpl.REFRESH_DELAYS_MS) {
            if (delay > 0) {
                await this.wait(delay);
            }

            if (ticket !== this.ticket) {
                return;
            }

            const newest = await this.readNewestPage(ticket);

            if (newest === false || !expectNewRecord || newest !== previousNewest) {
                break;
            }
        }

        if (ticket === this.ticket) {
            this.setRefreshing(false);
        }
    }

    /**
     * Looks again while a summary is being written, quietly.
     *
     * Not `refresh`: that waits for a new record, and a summary arriving is the same record gaining
     * a sentence. It leaves `refreshing` alone too: the row already says it is summarising.
     */
    private async pollForSummaries(): Promise<void> {
        const ticket = this.nextTicket();
        await this.readNewestPage(ticket);
    }

    /**
     * Reads the newest page and merges it into what is on screen. Returns the newest record's id,
     * or `false` when the read was superseded or failed, which it reports to nobody.
     */
    private async readNewestPage(ticket: number): Promise<string | null | false> {
        const params = this.pageParams(null);
        const result = await this.listRecords.execute(params);

        if (ticket !== this.ticket || result.isFail()) {
            return false;
        }

        this.mergeNewestPage(result.value);
        return this.records.newestId();
    }

    private pageParams(after: string | null): ListActivityRecordsUseCase.Params {
        const entry = this.entry!;

        return {
            targetType: ActivityPanelPresenterImpl.TARGET_TYPE,
            targetId: entry.entryId,
            modelId: entry.modelId,
            revision: this.filters.revision,
            actorId: this.filters.actorId,
            limit: ActivityPanelPresenterImpl.PAGE_SIZE,
            after
        };
    }

    private nextTicket(): number {
        this.ticket++;
        this.clearTimers();
        return this.ticket;
    }

    private wait(ms: number): Promise<void> {
        return new Promise(resolve => {
            this.retryTimer = setTimeout(resolve, ms);
        });
    }

    private clearTimers(): void {
        if (this.retryTimer) {
            clearTimeout(this.retryTimer);
            this.retryTimer = null;
        }

        if (this.pollTimer) {
            clearTimeout(this.pollTimer);
            this.pollTimer = null;
        }
    }

    /**
     * Looks again in a while if anything on screen still expects a sentence. A poll that brings
     * the sentence in clears the condition, and nothing is scheduled after it.
     */
    private schedulePoll(): void {
        if (this.pollTimer) {
            clearTimeout(this.pollTimer);
            this.pollTimer = null;
        }

        if (!this.records.isAwaitingSummary()) {
            return;
        }

        this.pollTimer = setTimeout(() => {
            this.pollTimer = null;
            void this.pollForSummaries();
        }, ActivityPanelPresenterImpl.SUMMARY_POLL_MS);
    }

    private forgetTimeline(): void {
        this.clearTimers();
        this.loadedKey = null;
        this.records = TimelineRecords.empty();
        this.catalog = TimelineRecords.empty();
        this.cursor = null;
        this.hasMore = false;
        this.paged = false;
        this.loading = false;
        this.loadingMore = false;
        this.refreshing = false;
        this.error = null;
        this.filters = TimelineFilters.none();
        this.overrides = {};
    }

    private startLoading(): void {
        this.loading = true;
        this.refreshing = false;
        this.error = null;
    }

    private startLoadingMore(): void {
        this.loadingMore = true;
        this.error = null;
    }

    private failLoading(message: string): void {
        this.loading = false;
        this.loadingMore = false;
        this.error = message;
    }

    private setRefreshing(refreshing: boolean): void {
        this.refreshing = refreshing;
    }

    private replacePage(page: ListOutput, key: string): void {
        this.loadedKey = key;
        const records = TimelineRecords.of(page.records);
        this.setRecords(records);
        this.cursor = page.cursor;
        this.hasMore = page.hasMore;
        this.paged = false;
        this.loading = false;
        this.loadingMore = false;
        this.schedulePoll();
    }

    private appendPage(page: ListOutput): void {
        const records = this.records.appended(page.records);
        this.setRecords(records);
        this.cursor = page.cursor;
        this.hasMore = page.hasMore;
        this.paged = true;
        this.loadingMore = false;
        this.schedulePoll();
    }

    /**
     * With older pages on screen, the newest page merges in front of them and the cursor stays:
     * the oldest row is still the oldest, and this page's cursor would serve rows already shown.
     */
    private mergeNewestPage(page: ListOutput): void {
        if (this.paged) {
            const merged = this.records.mergedWithNewest(page.records);
            this.setRecords(merged);
        } else {
            const records = TimelineRecords.of(page.records);
            this.setRecords(records);
            this.cursor = page.cursor;
            this.hasMore = page.hasMore;
        }

        this.schedulePoll();
    }

    private setRecords(records: TimelineRecords): void {
        this.records = records;

        if (!this.filters.isActive()) {
            this.catalog = records;
        }
    }
}

export const ActivityPanelPresenter = PresenterAbstraction.createImplementation({
    implementation: ActivityPanelPresenterImpl,
    dependencies: [ListActivityRecordsUseCase]
});
