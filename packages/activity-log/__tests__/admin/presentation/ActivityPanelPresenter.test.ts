import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { TimelineRecordDto } from "~/admin/domain/TimelineRecordDto.js";
import { ListActivityRecordsFeature } from "~/admin/features/listActivityRecords/feature.js";
import { ListActivityRecordsGateway } from "~/admin/features/listActivityRecords/index.js";
import { ActivityPanelFeature } from "~/admin/presentation/activityPanel/feature.js";
import { ActivityPanelPresenter } from "~/admin/presentation/activityPanel/index.js";

/*
 * The panel's behaviour, through the presenter's commands and its `vm`, with only the gateway
 * replaced. Most of what matters here is invisible in markup: whether a refresh raises the loading
 * state, whether it retries while the read model catches up, and when polling stops.
 */

let seq = 0;

const record = (overrides: Partial<TimelineRecordDto> = {}): TimelineRecordDto => {
    seq++;
    return {
        id: `rec-${seq}`,
        targetType: "cms-entry",
        targetId: "abc",
        revision: "abc#0001",
        timestamp: "2026-09-10T10:00:00.000Z",
        actor: { id: "u-1", type: "admin", displayName: "Ada" },
        action: "entry.update",
        source: "admin",
        correlationId: `corr-${seq}`,
        changeset: [],
        truncated: false,
        ...overrides
    };
};

type Response = ListActivityRecordsGateway.Output | Error;

const page = (
    records: TimelineRecordDto[],
    overrides: Partial<ListActivityRecordsGateway.Output> = {}
): ListActivityRecordsGateway.Output => {
    return { records, cursor: null, hasMore: false, ...overrides };
};

/**
 * A gateway serving a scripted sequence of responses, the last one repeating. Repeating matters:
 * the retry loop keeps asking, and a script that ran out would fail on something unrelated.
 */
const scriptedGateway = (responses: Response[]) => {
    const execute = vi.fn(async (_params: ListActivityRecordsGateway.Params) => {
        const index = Math.min(execute.mock.calls.length - 1, responses.length - 1);
        const next = responses[index]!;

        if (next instanceof Error) {
            throw next;
        }

        return next;
    });

    return { execute };
};

const createPresenter = (gateway: ListActivityRecordsGateway.Interface) => {
    const container = new Container();
    ListActivityRecordsFeature.register(container);
    container.registerInstance(ListActivityRecordsGateway, gateway);
    ActivityPanelFeature.register(container);

    return container.resolve(ActivityPanelPresenter);
};

const entry = (
    savedOn: string,
    overrides: Partial<ActivityPanelPresenter.Entry> = {}
): ActivityPanelPresenter.Entry => {
    return {
        entryId: "abc",
        modelId: "article",
        revision: "abc#0001",
        status: "draft",
        revisionStatuses: {},
        hiddenFieldIds: [],
        written: { id: "abc#0001", savedOn },
        ...overrides
    };
};

/** Moves the fake clock and lets whatever it scheduled settle. */
const advance = async (ms: number) => {
    await vi.advanceTimersByTimeAsync(ms);
};

/** Opens the panel on the entry and lets the first load settle. */
const open = async (presenter: ActivityPanelPresenter.Interface) => {
    const opened = entry("v1");
    presenter.setEntry(opened);
    presenter.show();
    await advance(0);
};

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

describe("opening the panel", () => {
    it("fetches nothing until the panel is first opened", async () => {
        // An entry's history is the feature's most expensive read. Fetching it for every entry
        // anyone opens would put that cost on a screen nobody asked it for.
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);

        const shown = entry("v1");
        presenter.setEntry(shown);
        await advance(0);

        expect(gateway.execute).not.toHaveBeenCalled();
        expect(presenter.vm.open).toBe(false);
        expect(presenter.vm.mounted).toBe(false);
    });

    it("fetches once on the first open and leaves the loading state", async () => {
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);

        await open(presenter);

        expect(gateway.execute).toHaveBeenCalledTimes(1);
        expect(presenter.vm.loading).toBe(false);
        expect(presenter.vm.status).toBe("populated");
        expect(presenter.vm.groups).toHaveLength(1);
    });

    it("asks for the entry's timeline in its model, a page at a time", async () => {
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);

        await open(presenter);

        expect(gateway.execute).toHaveBeenCalledWith({
            targetType: "cms-entry",
            targetId: "abc",
            modelId: "article",
            revision: null,
            actorId: null,
            limit: 25,
            after: null
        });
    });

    it("keeps the panel mounted after it closes, and doesn't fetch again on reopening", async () => {
        // Mounted so it can animate closed instead of vanishing.
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        presenter.toggle();

        expect(presenter.vm.open).toBe(false);
        expect(presenter.vm.mounted).toBe(true);

        presenter.toggle();
        await advance(0);

        expect(presenter.vm.open).toBe(true);
        expect(gateway.execute).toHaveBeenCalledTimes(1);
    });

    it("loads when the entry arrives after the panel was opened", async () => {
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);

        presenter.show();
        await advance(0);
        expect(gateway.execute).not.toHaveBeenCalled();

        const arrived = entry("v1");
        presenter.setEntry(arrived);
        await advance(0);

        expect(gateway.execute).toHaveBeenCalledTimes(1);
    });
});

describe("refreshing after a save", () => {
    it("does not treat the entry it opened on as a write", async () => {
        // The first load already covers it. Refreshing on top would fetch the same page twice on
        // every entry open.
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        const same = entry("v1");
        presenter.setEntry(same);
        await advance(0);

        expect(gateway.execute).toHaveBeenCalledTimes(1);
    });

    it("refetches when the entry has been saved", async () => {
        const first = record({ action: "entry.create" });
        const saved = record({ action: "entry.update" });
        const gateway = scriptedGateway([page([first]), page([saved, first])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        expect(presenter.vm.groups[0]!.rows).toHaveLength(1);

        const afterSave = entry("v2");
        presenter.setEntry(afterSave);
        await advance(0);

        expect(gateway.execute).toHaveBeenCalledTimes(2);
        expect(presenter.vm.groups[0]!.rows).toHaveLength(2);
    });

    it("does not raise the loading state, so the rows stay on screen", async () => {
        // The loading state shows a skeleton in place of the timeline, and a save would blank what
        // the reader is looking at.
        const first = record();
        const gateway = scriptedGateway([page([first]), page([record(), first])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        const afterSave = entry("v2");
        presenter.setEntry(afterSave);

        expect(presenter.vm.loading).toBe(false);
        expect(presenter.vm.refreshing).toBe(true);

        await advance(0);

        expect(presenter.vm.loading).toBe(false);
    });

    it("refreshes on a save made before the panel was ever opened only through its first load", async () => {
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);

        const before = entry("v1");
        presenter.setEntry(before);
        const saved = entry("v2");
        presenter.setEntry(saved);
        presenter.show();
        await advance(0);

        expect(gateway.execute).toHaveBeenCalledTimes(1);
    });
});

describe("waiting for an eventually consistent read model", () => {
    it("retries until the new record appears", async () => {
        // Two stale responses, then the record lands: what DynamoDB with OpenSearch does while
        // the stream catches up. Distinct actions, so the two rows don't collapse into one.
        const first = record({ action: "entry.create" });
        const saved = record({ action: "entry.update" });
        const gateway = scriptedGateway([
            page([first]),
            page([first]),
            page([first]),
            page([saved, first])
        ]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        const afterSave = entry("v2");
        presenter.setEntry(afterSave);

        // The first attempt is immediate and comes back stale.
        await advance(0);
        expect(gateway.execute).toHaveBeenCalledTimes(2);
        expect(presenter.vm.refreshing).toBe(true);

        // 400ms, then 800ms, when it lands.
        await advance(400);
        await advance(800);

        expect(gateway.execute).toHaveBeenCalledTimes(4);
        expect(presenter.vm.refreshing).toBe(false);
        expect(presenter.vm.groups[0]!.rows).toHaveLength(2);
    });

    it("stops after its budget, keeping what it has and reporting no error", async () => {
        // A save that produced no record looks the same as one still in flight, so the loop gives
        // up quietly rather than spin or claim a failure.
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        const afterSave = entry("v2");
        presenter.setEntry(afterSave);
        await advance(10_000);

        // The first load plus five bounded attempts, and then it stops.
        expect(gateway.execute).toHaveBeenCalledTimes(6);
        expect(presenter.vm.refreshing).toBe(false);
        expect(presenter.vm.error).toBeNull();
        expect(presenter.vm.groups[0]!.rows).toHaveLength(1);

        await advance(10_000);
        expect(gateway.execute).toHaveBeenCalledTimes(6);
    });

    it("does not wait when a filter is on", async () => {
        // A new record may not match the filter, so "nothing new arrived" is no evidence of a
        // lagging read model.
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        presenter.setActorFilter("u-9");
        await advance(0);

        const callsBeforeSave = gateway.execute.mock.calls.length;
        const afterSave = entry("v2");
        presenter.setEntry(afterSave);
        await advance(10_000);

        expect(gateway.execute).toHaveBeenCalledTimes(callsBeforeSave + 1);
    });
});

describe("a read that fails", () => {
    it("shows the API's message in the vm when the timeline can't load, and nothing throws", async () => {
        const refusal = new GatewayError({
            code: "ActivityLog/Timeline/NotAuthorized",
            message: "Not authorized to read activity for this target."
        });
        const gateway = scriptedGateway([refusal]);
        const presenter = createPresenter(gateway);

        await open(presenter);

        expect(presenter.vm.loading).toBe(false);
        expect(presenter.vm.error).toBe("Not authorized to read activity for this target.");
        expect(presenter.vm.groups).toEqual([]);
    });

    it("shows a network failure the same way", async () => {
        const gateway = scriptedGateway([new Error("Failed to fetch")]);
        const presenter = createPresenter(gateway);

        await open(presenter);

        expect(presenter.vm.error).toBe("Failed to fetch");
    });

    it("loads again on reload, and clears the error once it does", async () => {
        const gateway = scriptedGateway([new Error("Failed to fetch"), page([record()])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        await presenter.reload();

        expect(presenter.vm.error).toBeNull();
        expect(presenter.vm.groups).toHaveLength(1);
    });

    it("keeps the timeline when a refresh after a save fails", async () => {
        // The reader didn't ask for this read. "Could not load activity" in place of a good
        // timeline over a blip is worse than stale rows.
        const gateway = scriptedGateway([page([record()]), new Error("network down")]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        const afterSave = entry("v2");
        presenter.setEntry(afterSave);
        await advance(0);

        expect(presenter.vm.error).toBeNull();
        expect(presenter.vm.refreshing).toBe(false);
        expect(presenter.vm.groups[0]!.rows).toHaveLength(1);
    });
});

describe("waiting for a summary", () => {
    it("looks again while a row is still expecting one", async () => {
        // A summary lands about a minute after the save, with nothing to announce it. Without
        // this the row says it is summarising until the reader reloads the page.
        const pending = record({ summaryPending: true });
        const gateway = scriptedGateway([page([pending])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        expect(gateway.execute).toHaveBeenCalledTimes(1);

        await advance(10_000);

        expect(gateway.execute).toHaveBeenCalledTimes(2);
    });

    it("stops once the summary arrives", async () => {
        const pending = record({ id: "rec-a", summaryPending: true });
        const settled: TimelineRecordDto = {
            ...pending,
            summaryPending: false,
            summary: "Rewrote the intro.",
            summaryKind: "ai"
        };
        const gateway = scriptedGateway([page([pending]), page([settled])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        await advance(10_000);

        expect(presenter.vm.groups[0]!.rows[0]!.summary?.text).toBe("Rewrote the intro.");

        const afterArrival = gateway.execute.mock.calls.length;
        await advance(60_000);

        // Nothing is waiting any more, so nothing is asked.
        expect(gateway.execute).toHaveBeenCalledTimes(afterArrival);
    });

    it("stops when the API gives up on a job that never ran", async () => {
        // The bound lives on the API: a record that waited too long stops reporting itself as
        // pending. A counter here would be a second place for that decision, forgotten on reload.
        const pending = record({ id: "rec-a", summaryPending: true });
        const expired: TimelineRecordDto = { ...pending, summaryPending: false };
        const gateway = scriptedGateway([page([pending]), page([expired])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        await advance(10_000);

        const afterExpiry = gateway.execute.mock.calls.length;
        await advance(60_000);

        expect(gateway.execute).toHaveBeenCalledTimes(afterExpiry);
        expect(presenter.vm.groups[0]!.rows[0]!.summary).toBeNull();
        expect(presenter.vm.groups[0]!.rows[0]!.summaryPending).toBe(false);
    });

    it("does not poll a timeline with nothing pending", async () => {
        // Nearly every timeline. Polling regardless would put a request every ten seconds on every
        // open entry in the product.
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        await advance(60_000);

        expect(gateway.execute).toHaveBeenCalledTimes(1);
    });

    it("polls quietly, without saying the panel is updating", async () => {
        // The row already says it is summarising. A second indicator would be noise about noise.
        const gateway = scriptedGateway([page([record({ summaryPending: true })])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        await advance(10_000);

        expect(presenter.vm.refreshing).toBe(false);
        expect(presenter.vm.loading).toBe(false);
    });
});

describe("filters", () => {
    it("reloads with a filter and keeps offering the revisions the filter excluded", async () => {
        // The API filters, so the filtered rows hold one revision. Menus built from them would
        // offer only the value already chosen.
        const gateway = scriptedGateway([
            page([record({ revision: "abc#0002" }), record({ revision: "abc#0001" })]),
            page([record({ revision: "abc#0002" })])
        ]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        presenter.setRevisionFilter("abc#0002");
        await advance(0);

        const lastCall = gateway.execute.mock.calls.at(-1)!;
        expect(lastCall[0].revision).toBe("abc#0002");
        expect(presenter.vm.filters.revision).toBe("abc#0002");
        expect(presenter.vm.filtersActive).toBe(true);
        expect(presenter.vm.groups).toHaveLength(1);
        const offered = presenter.vm.revisionOptions.map(option => option.revision);
        expect(offered).toEqual(["abc#0002", "abc#0001"]);
    });

    it("counts the applied filters for the filter button", async () => {
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        presenter.setRevisionFilter("abc#0001");
        presenter.setActorFilter("u-1");
        await advance(0);

        expect(presenter.vm.filterBar.count).toBe(2);

        presenter.setRevisionFilter(null);
        await advance(0);

        expect(presenter.vm.filterBar.count).toBe(1);
    });

    it("says how to widen a timeline its filters emptied, naming only controls on screen", async () => {
        const gateway = scriptedGateway([page([record()]), page([])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        presenter.setActorFilter("u-9");
        await advance(0);

        expect(presenter.vm.status).toBe("empty-filtered");
        expect(presenter.vm.emptyFilteredHint).toBe(
            "Open the filter bar and set either dropdown back to All to widen the timeline."
        );

        presenter.toggleFilterBar();

        expect(presenter.vm.filterBar.open).toBe(true);
        expect(presenter.vm.emptyFilteredHint).toBe(
            "Set either dropdown back to All to widen the timeline."
        );
    });

    it("drops the revisions opened or closed by hand when a filter changes", async () => {
        // A revision closed before filtering would stay closed after, hiding what the filter
        // matched behind a band saying how many saves it holds.
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        presenter.toggleRevision("abc#0001");
        expect(presenter.vm.groups[0]!.open).toBe(false);

        presenter.setActorFilter("u-1");
        await advance(0);

        expect(presenter.vm.groups[0]!.open).toBe(true);
    });
});

describe("revision groups", () => {
    it("opens the revision the form shows, and a click on a band toggles it", async () => {
        const gateway = scriptedGateway([
            page([
                record({ revision: "abc#0002", timestamp: "2026-09-11T10:00:00.000Z" }),
                record({ revision: "abc#0001" })
            ])
        ]);
        const presenter = createPresenter(gateway);

        await open(presenter);

        const openOf = () => presenter.vm.groups.map(group => [group.revision, group.open]);
        expect(openOf()).toEqual([
            ["abc#0002", false],
            ["abc#0001", true]
        ]);

        presenter.toggleRevision("abc#0002");
        presenter.toggleRevision("abc#0001");

        expect(openOf()).toEqual([
            ["abc#0002", true],
            ["abc#0001", false]
        ]);
    });

    it("labels each revision with its status from the form's revision list", async () => {
        const gateway = scriptedGateway([
            page([
                record({ revision: "abc#0002", timestamp: "2026-09-11T10:00:00.000Z" }),
                record({ revision: "abc#0001" })
            ])
        ]);
        const presenter = createPresenter(gateway);

        const shown = entry("v1", {
            revision: "abc#0002",
            status: "draft",
            revisionStatuses: { "abc#0001": "published" }
        });
        presenter.setEntry(shown);
        presenter.show();
        await advance(0);

        const groups = presenter.vm.groups.map(group => [
            group.label,
            group.status,
            group.isCurrent
        ]);
        expect(groups).toEqual([
            ["Revision 2", "draft", true],
            ["Revision 1", "published", false]
        ]);
    });
});

describe("paging", () => {
    it("loads older activity after what is on screen", async () => {
        const newer = record({ action: "entry.publish" });
        const older = record({ action: "entry.create" });
        const gateway = scriptedGateway([
            page([newer], { cursor: "cursor-1", hasMore: true }),
            page([older])
        ]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        expect(presenter.vm.hasMore).toBe(true);

        await presenter.loadMore();

        const lastCall = gateway.execute.mock.calls.at(-1)!;
        expect(lastCall[0].after).toBe("cursor-1");
        expect(presenter.vm.hasMore).toBe(false);
        const rows = presenter.vm.groups[0]!.rows.map(row => row.action);
        expect(rows).toEqual(["entry.publish", "entry.create"]);
    });

    it("keeps older pages and their cursor when a save refreshes the newest page", async () => {
        // The oldest row is still the oldest, so the cursor still says what comes after it.
        const newest = record({ action: "entry.publish" });
        const older = record({ action: "entry.create", timestamp: "2026-09-09T10:00:00.000Z" });
        const saved = record({ action: "entry.unpublish", timestamp: "2026-09-12T10:00:00.000Z" });
        const gateway = scriptedGateway([
            page([newest], { cursor: "cursor-1", hasMore: true }),
            page([older], { cursor: "cursor-2", hasMore: true }),
            page([saved, newest], { cursor: "cursor-9", hasMore: true })
        ]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        await presenter.loadMore();
        const afterSave = entry("v2");
        presenter.setEntry(afterSave);
        await advance(0);

        const rows = presenter.vm.groups[0]!.rows.map(row => row.action);
        expect(rows).toEqual(["entry.unpublish", "entry.publish", "entry.create"]);

        await presenter.loadMore();

        const lastCall = gateway.execute.mock.calls.at(-1)!;
        expect(lastCall[0].after).toBe("cursor-2");
    });
});

describe("another entry", () => {
    it("starts over for a different entry: rows, filters and the revisions opened by hand", async () => {
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        presenter.setActorFilter("u-1");
        await advance(0);

        const other = entry("v1", { entryId: "xyz", revision: "xyz#0001" });
        presenter.setEntry(other);
        await advance(0);

        const lastCall = gateway.execute.mock.calls.at(-1)!;
        expect(lastCall[0].targetId).toBe("xyz");
        expect(lastCall[0].actorId).toBeNull();
        expect(presenter.vm.filtersActive).toBe(false);
    });
});

describe("fields the reader may not see", () => {
    it("withholds them from a row, says how many, and drops the row's summary", async () => {
        // The summary is one sentence about the whole save, and a field can't be taken out of it.
        const touched = record({
            changeset: [
                { path: "title", label: "Title" },
                { path: "salary", label: "Salary" }
            ],
            summary: "Changed Salary from “1” to “2”.",
            summaryKind: "deterministic"
        });
        const gateway = scriptedGateway([page([touched])]);
        const presenter = createPresenter(gateway);

        const shown = entry("v1", { hiddenFieldIds: ["salary"] });
        presenter.setEntry(shown);
        presenter.show();
        await advance(0);

        const row = presenter.vm.groups[0]!.rows[0]!;
        expect(row.changedFieldCount).toBe(1);
        expect(row.hiddenFieldCount).toBe(1);
        expect(row.fieldsLine).toBe("Title");
        expect(row.summary).toBeNull();
        expect(row.truncated).toBe(true);
    });
});

describe("disposing", () => {
    it("resets everything, so the next form doesn't inherit the last one's panel", async () => {
        const gateway = scriptedGateway([page([record({ summaryPending: true })])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        presenter.toggleFilterBar();
        presenter.dispose();

        expect(presenter.vm.open).toBe(false);
        expect(presenter.vm.mounted).toBe(false);
        expect(presenter.vm.filterBar.open).toBe(false);
        expect(presenter.vm.groups).toEqual([]);

        // The pending summary's poll is cancelled with it.
        await advance(60_000);
        expect(gateway.execute).toHaveBeenCalledTimes(1);
    });

    it("drops a response that arrives after it", async () => {
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);

        const shown = entry("v1");
        presenter.setEntry(shown);
        presenter.show();
        presenter.dispose();
        await advance(0);

        expect(presenter.vm.groups).toEqual([]);
        expect(presenter.vm.loading).toBe(false);
    });
});
