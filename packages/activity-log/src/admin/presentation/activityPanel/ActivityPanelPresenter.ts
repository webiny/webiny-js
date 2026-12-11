import { compareStructural } from "mobx";
import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { reaction } from "mobx";
import type { IReactionDisposer } from "mobx";
import { AccessControlRuleMatcher } from "@webiny/app-admin/features/formModel/abstractions.js";
import { EntryKey } from "~/admin/domain/EntryKey.js";
import { HiddenFields } from "~/admin/domain/HiddenFields.js";
import { RevisionStatuses } from "~/admin/domain/RevisionStatuses.js";
import { Timeline } from "~/admin/domain/Timeline.js";
import { TimelineFilters } from "~/admin/domain/TimelineFilters.js";
import type { TimelineRecord } from "~/admin/domain/TimelineRecord.js";
import { TimelineRecords } from "~/admin/domain/TimelineRecords.js";
import { WriteSignature } from "~/admin/domain/WriteSignature.js";
import { ListActivityRecordsUseCase } from "~/admin/features/listActivityRecords/index.js";
import { ActivityPanelPresenter as PresenterAbstraction } from "./abstractions.js";
import type { IActivityRevisionGroupVm } from "./abstractions.js";
import { TimelineToViewModelMapper } from "./TimelineToViewModelMapper.js";

type ListOutput = ListActivityRecordsUseCase.Output;

/**
 * A read the timeline skipped while the panel was closed: a save to refresh for, or a summary to
 * look for. A save outranks a summary, because the refresh after it reads the summaries too.
 */
type MissedRead = "save" | "summaries";

/**
 * The activity panel beside an entry form: whether it is open, and the timeline inside it.
 *
 * One presenter for both, because the toggle lives in the entry header and the panel in the form
 * content, and neither owns the other. A singleton, so `dispose()` resets everything.
 *
 * The panel is closed by default and fetches nothing until it is first opened: an entry's history
 * is the feature's most expensive read, and it waits for a deliberate click. Closed again, it stops
 * reading in the background: a save or a summary it would have read for is noted, and read once
 * when the panel opens.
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

    /**
     * How many older pages one load reads on its own when nothing it holds is visible to the
     * reader. Bounded, so an entry with a long run of saves the reader can't see costs a few reads
     * and then offers "load older", rather than walking the whole history behind a spinner.
     */
    private static readonly HIDDEN_PAGE_BUDGET = 3;

    private opened = false;
    private mounted = false;
    private entry: PresenterAbstraction.Entry | null = null;
    /** The entry the records on screen belong to. */
    private loadedKey: EntryKey | null = null;
    /** What the timeline skipped reading while the panel was closed. */
    private missed: MissedRead | null = null;
    /** The entry as it was when the timeline last caught up with it. */
    private signature = WriteSignature.of(null);
    private records = TimelineRecords.empty();
    /** The last records read with no filter on, which the filter menus are built from. */
    private catalog = TimelineRecords.empty();
    private cursor: string | null = null;
    private hasMore = false;
    /** Older pages this load may still read on its own to get past records the reader can't see. */
    private hiddenPagesLeft = ActivityPanelPresenterImpl.HIDDEN_PAGE_BUDGET;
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
    /** Stops following the form's entry. */
    private unfollow: IReactionDisposer | null = null;

    constructor(
        private listRecords: ListActivityRecordsUseCase.Interface,
        private ruleMatcher: AccessControlRuleMatcher.Interface
    ) {
        makeAutoObservable<
            ActivityPanelPresenterImpl,
            | "listRecords"
            | "ruleMatcher"
            | "ticket"
            | "retryTimer"
            | "pollTimer"
            | "unfollow"
            | "entry"
        >(this, {
            listRecords: false,
            ruleMatcher: false,
            ticket: false,
            retryTimer: false,
            pollTimer: false,
            unfollow: false,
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
            available: this.entry !== null,
            open: this.opened,
            mounted: this.mounted,
            loading: this.loading || this.readingPastHiddenRecords,
            loadingMore: this.loadingMore,
            refreshing: this.refreshing,
            error: this.error,
            hasMore: this.hasMore,
            status: timeline.state.status,
            headline: timeline.headline.toString(),
            recordedFrom,
            coverageNotice: TimelineToViewModelMapper.coverageNotice(coverage),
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
            filterMenus: {
                revision: TimelineToViewModelMapper.revisionMenu(timeline.options, this.filters),
                actor: TimelineToViewModelMapper.actorMenu(timeline.options, this.filters)
            },
            groups: this.groups
        };
    }

    setEntry(entry: PresenterAbstraction.Entry): void {
        const key = EntryKey.of(entry);
        const signature = WriteSignature.of(entry.written);
        const previousKey = this.entry ? EntryKey.of(this.entry) : null;

        this.entry = entry;

        if (!key.equals(previousKey)) {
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
        if (!key.equals(this.loadedKey)) {
            return;
        }

        if (!this.opened) {
            this.owe("save");
            return;
        }

        void this.refresh();
    }

    follow(source: () => PresenterAbstraction.Entry | null): void {
        this.stopFollowing();

        // Structural: the source builds a new entry object on every read, and only a different
        // entry, or the same one written again, is news to `setEntry`.
        this.unfollow = reaction(source, entry => this.receive(entry), {
            fireImmediately: true,
            equals: compareStructural
        });
    }

    show(): void {
        this.opened = true;

        if (this.mounted) {
            this.catchUp();
            return;
        }

        this.mounted = true;

        if (this.entry) {
            void this.loadFirstPage();
        }
    }

    hide(): void {
        this.opened = false;
        this.pauseBackgroundReads();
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
        this.hiddenPagesLeft = ActivityPanelPresenterImpl.HIDDEN_PAGE_BUDGET;
        await this.readOlderPage();
    }

    async reload(): Promise<void> {
        await this.loadFirstPage();
    }

    dispose(): void {
        this.stopFollowing();
        this.nextTicket();
        this.opened = false;
        this.mounted = false;
        this.entry = null;
        this.signature = WriteSignature.of(null);
        this.filterBarOpen = false;
        this.forgetTimeline();
    }

    /**
     * Its own computed, so the flags the panel flips most (loading, the filter bar) rebuild the
     * view model around the rows and not the rows themselves.
     */
    private get groups(): IActivityRevisionGroupVm[] {
        return TimelineToViewModelMapper.toGroups(this.timeline, this.overrides);
    }

    /**
     * The fields the model's access rules hide from this reader. Its own computed, so the model is
     * walked again only when the form's entry changes, not every time the timeline is rebuilt.
     */
    private get hidden(): HiddenFields {
        if (!this.entry) {
            return HiddenFields.none();
        }

        return HiddenFields.fromModel(this.entry.model, this.ruleMatcher);
    }

    /** The records on screen, without the fields this reader may not see. */
    private get visibleRecords(): TimelineRecord[] {
        return this.records.visibleTo(this.hidden);
    }

    /**
     * True while an older page is read only because nothing held is visible to the reader. The
     * panel shows its loading state, not an empty timeline with older activity still unread.
     */
    private get readingPastHiddenRecords(): boolean {
        return this.loadingMore && this.visibleRecords.length === 0;
    }

    private get timeline(): Timeline {
        const records = this.visibleRecords;
        const statuses = RevisionStatuses.of({
            currentRevision: this.entry?.revision,
            currentStatus: this.entry?.status,
            statuses: this.entry?.revisionStatuses
        });
        // Built from visible records too: a save that touched only hidden fields would otherwise
        // offer its actor and revision in the menus, and lead to an empty timeline.
        let catalog = records;

        if (this.filters.isActive()) {
            catalog = this.catalog.visibleTo(this.hidden);
        }

        return Timeline.build({
            records,
            filters: this.filters,
            hasMore: this.hasMore,
            statuses,
            catalog
        });
    }

    private receive(entry: PresenterAbstraction.Entry | null): void {
        if (entry) {
            this.setEntry(entry);
            return;
        }

        this.leaveEntry();
    }

    /** No saved entry on the form: nothing to show, and nothing left from the last one. */
    private leaveEntry(): void {
        this.nextTicket();
        this.entry = null;
        this.signature = WriteSignature.of(null);
        this.forgetTimeline();
    }

    private stopFollowing(): void {
        if (!this.unfollow) {
            return;
        }

        this.unfollow();
        this.unfollow = null;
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

    private async readOlderPage(): Promise<void> {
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

    private async loadFirstPage(): Promise<void> {
        if (!this.entry) {
            return;
        }

        const ticket = this.nextTicket();
        const key = EntryKey.of(this.entry);
        this.hiddenPagesLeft = ActivityPanelPresenterImpl.HIDDEN_PAGE_BUDGET;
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

        if (ticket !== this.ticket) {
            return;
        }

        this.setRefreshing(false);
        // Only now: reading an older page takes a new ticket, which would end the retries above.
        this.readPastHiddenRecords();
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

    /**
     * The read this one supersedes will never settle, so the state it raised goes with it. Each
     * read raises its own flag after taking its ticket.
     */
    private nextTicket(): number {
        this.ticket++;
        this.clearTimers();
        this.loading = false;
        this.loadingMore = false;
        this.refreshing = false;
        return this.ticket;
    }

    /** A refresh still retrying, or a poll waiting to fire, stops and is owed to the next open. */
    private pauseBackgroundReads(): void {
        if (this.refreshing) {
            this.owe("save");
            this.nextTicket();
            return;
        }

        if (this.pollTimer) {
            this.owe("summaries");
            this.nextTicket();
        }
    }

    /** Reads once what the timeline skipped while the panel was closed. */
    private catchUp(): void {
        const missed = this.missed;
        this.missed = null;

        if (missed === "save") {
            void this.refresh();
            return;
        }

        if (missed === "summaries") {
            void this.pollForSummaries();
        }
    }

    private owe(read: MissedRead): void {
        if (this.missed === "save") {
            return;
        }

        this.missed = read;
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

        if (!this.opened) {
            this.owe("summaries");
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
        this.missed = null;
        this.records = TimelineRecords.empty();
        this.catalog = TimelineRecords.empty();
        this.cursor = null;
        this.hasMore = false;
        this.hiddenPagesLeft = ActivityPanelPresenterImpl.HIDDEN_PAGE_BUDGET;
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

    private replacePage(page: ListOutput, key: EntryKey): void {
        this.loadedKey = key;
        const records = TimelineRecords.of(page.records);
        this.setRecords(records);
        this.cursor = page.cursor;
        this.hasMore = page.hasMore;
        this.paged = false;
        this.loading = false;
        this.loadingMore = false;
        this.schedulePoll();
        this.readPastHiddenRecords();
    }

    private appendPage(page: ListOutput): void {
        const records = this.records.appended(page.records);
        this.setRecords(records);
        this.cursor = page.cursor;
        this.hasMore = page.hasMore;
        this.paged = true;
        this.loadingMore = false;
        this.schedulePoll();
        this.readPastHiddenRecords();
    }

    /**
     * Reads the next page when every record held touched only fields hidden from the reader. Those
     * records show nothing, so the panel would look empty while visible activity waits on a later
     * page. Once the budget is spent, the reader is offered "load older" instead.
     *
     * Not run after a summary poll: a poll only brings sentences to records already held.
     */
    private readPastHiddenRecords(): void {
        if (!this.hasMore || this.hiddenPagesLeft === 0 || this.visibleRecords.length > 0) {
            return;
        }

        this.hiddenPagesLeft--;
        void this.readOlderPage();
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

    /**
     * Keeps the records held when a read brought the same ones back, as most summary polls do, so
     * nothing downstream of them is rebuilt for nothing.
     */
    private setRecords(records: TimelineRecords): void {
        if (!records.equals(this.records)) {
            this.records = records;
        }

        if (this.filters.isActive() || records.equals(this.catalog)) {
            return;
        }

        this.catalog = records;
    }
}

export const ActivityPanelPresenter = PresenterAbstraction.createImplementation({
    implementation: ActivityPanelPresenterImpl,
    dependencies: [ListActivityRecordsUseCase, AccessControlRuleMatcher]
});
