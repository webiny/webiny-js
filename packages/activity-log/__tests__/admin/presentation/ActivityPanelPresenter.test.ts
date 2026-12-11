import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { autorun } from "mobx";
import { observableRef } from "mobx";
import { makeAutoObservable } from "mobx";
import { Container } from "@webiny/di";
import { FormModelFeature } from "@webiny/app-admin/features/formModel/feature.js";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/abstractions.js";
import { Identity } from "@webiny/app-admin/domain/Identity.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { FieldAccessRule } from "~/admin/domain/HiddenFields.js";
import type { PermissionedField } from "~/admin/domain/HiddenFields.js";
import { RowDisclosure } from "~/admin/domain/RowDisclosure.js";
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

const reader = (id: string, teamSlugs: string[] = []) => {
    const teams = teamSlugs.map(slug => ({ id: `${slug}-id`, slug, name: slug }));

    return Identity.createAuthenticated({
        id,
        type: "admin",
        displayName: id,
        roles: [],
        teams,
        permissions: [],
        profile: { external: false },
        currentTenant: { id: "root", name: "Root" },
        defaultTenant: { id: "root", name: "Root" }
    } as Identity.Data);
};

/**
 * The real presenter, with only the gateway and the signed-in reader replaced. Field access rules
 * go through the form model's own matcher, registered the way the admin registers it.
 */
const createPresenter = (
    gateway: ListActivityRecordsGateway.Interface,
    identity: Identity = reader("u-reader")
) => {
    const container = new Container();
    FormModelFeature.register(container);
    container.registerInstance(IdentityContext, {
        getIdentity: () => identity,
        setIdentity: () => {},
        clear: () => {}
    });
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
        model: { fields: [] },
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
    const noAccess = (value: string): FieldAccessRule => ({
        type: "accessControl",
        target: "identity",
        operator: "matches",
        value,
        action: "hide"
    });

    const modelField = (fieldId: string, rules: FieldAccessRule[] = []): PermissionedField => ({
        id: `${fieldId}-id`,
        fieldId,
        rules
    });

    const owner = reader("u-reader");
    const intern = reader("u-intern", ["interns"]);
    const editor = reader("u-editor", ["editors"]);

    /** A save that changed the title and the salary, with a sentence quoting the salary. */
    const salarySave = () =>
        record({
            changeset: [
                { path: "title", label: "Title" },
                { path: "salary", label: "Salary" }
            ],
            summary: "Changed Salary from “1” to “2”.",
            summaryKind: "deterministic"
        });

    const rowsOn = async (model: ActivityPanelPresenter.Entry["model"], identity: Identity) => {
        const saved = salarySave();
        const gateway = scriptedGateway([page([saved])]);
        const presenter = createPresenter(gateway, identity);

        const shown = entry("v1", { model });
        presenter.setEntry(shown);
        presenter.show();
        await advance(0);

        return presenter.vm.groups.flatMap(group => group.rows);
    };

    const openOn = async (model: ActivityPanelPresenter.Entry["model"], identity: Identity) => {
        const rows = await rowsOn(model, identity);
        return rows[0]!;
    };

    it("leaves them out of a row as though they never changed, and drops the row's summary", async () => {
        // The summary is one sentence about the whole save, and a field can't be taken out of it.
        const hide = [noAccess("admin:u-reader")];
        const fields = [modelField("title"), modelField("salary", hide)];

        const row = await openOn({ fields }, owner);

        expect(row.sentence).toBe("edited Title");
        expect(row.changedFieldCount).toBe(1);
        expect(row.fieldsLine).toBe("Title");
        expect(row.summary).toBeNull();
        expect(row.truncated).toBe(false);
        expect(row.runs[0]!.saves[0]!.truncated).toBe(false);
    });

    it("withholds a field a team rule hides from a member, and shows it to another reader", async () => {
        const hide = [noAccess("team:interns")];
        const fields = [modelField("title"), modelField("salary", hide)];

        const internRow = await openOn({ fields }, intern);
        const editorRow = await openOn({ fields }, editor);

        expect(internRow.fieldsLine).toBe("Title");
        expect(internRow.summary).toBeNull();

        expect(editorRow.fieldsLine).toBe("Title and Salary");
        expect(editorRow.summary?.text).toBe("Changed Salary from “1” to “2”.");
    });

    it("withholds a field placed in a tab hidden from the reader", async () => {
        const fields = [modelField("title"), modelField("salary")];
        const layout = [
            [
                {
                    type: "tabs",
                    tabs: [
                        { layout: [["title-id"]] },
                        { rules: [noAccess("team:interns")], layout: [["salary-id"]] }
                    ]
                }
            ]
        ];

        const internRow = await openOn({ fields, layout }, intern);
        const editorRow = await openOn({ fields, layout }, editor);

        expect(internRow.fieldsLine).toBe("Title");
        expect(internRow.summary).toBeNull();

        expect(editorRow.fieldsLine).toBe("Title and Salary");
        expect(editorRow.summary).not.toBeNull();
    });

    it("leaves out a save whose every field sits in a tabs block hidden from the reader", async () => {
        const fields = [modelField("title"), modelField("salary")];
        const layout = [
            [
                {
                    type: "tabs",
                    rules: [noAccess("admin:u-intern")],
                    tabs: [{ layout: [["title-id"]] }, { layout: [["salary-id"]] }]
                }
            ]
        ];

        const internRows = await rowsOn({ fields, layout }, intern);
        const editorRows = await rowsOn({ fields, layout }, editor);

        expect(internRows).toEqual([]);
        expect(editorRows).toHaveLength(1);
    });

    it("reads on past a page of saves the reader can't see, to the activity they can", async () => {
        const hide = [noAccess("admin:u-reader")];
        const fields = [modelField("title"), modelField("salary", hide)];
        const hiddenSave = record({ changeset: [{ path: "salary", label: "Salary" }] });
        const visibleSave = record({ changeset: [{ path: "title", label: "Title" }] });
        const gateway = scriptedGateway([
            page([hiddenSave], { cursor: "cursor-1", hasMore: true }),
            page([visibleSave])
        ]);
        const presenter = createPresenter(gateway, owner);

        const shown = entry("v1", { model: { fields } });
        presenter.setEntry(shown);
        presenter.show();
        await advance(0);

        const lastCall = gateway.execute.mock.calls.at(-1)!;
        expect(lastCall[0].after).toBe("cursor-1");
        expect(presenter.vm.status).toBe("populated");
        const rows = presenter.vm.groups.flatMap(group => group.rows);
        expect(rows.map(row => row.fieldsLine)).toEqual(["Title"]);
    });

    it("stays loading while it reads past saves the reader can't see", async () => {
        const hide = [noAccess("admin:u-reader")];
        const fields = [modelField("salary", hide)];
        const hiddenSave = record({ changeset: [{ path: "salary", label: "Salary" }] });
        const first = page([hiddenSave], { cursor: "cursor-1", hasMore: true });
        let releaseOlder: (output: ListActivityRecordsGateway.Output) => void = () => {};
        const older = new Promise<ListActivityRecordsGateway.Output>(resolve => {
            releaseOlder = resolve;
        });
        const execute = vi.fn(async (params: ListActivityRecordsGateway.Params) => {
            if (params.after) {
                return older;
            }

            return first;
        });
        const presenter = createPresenter({ execute }, owner);

        const shown = entry("v1", { model: { fields } });
        presenter.setEntry(shown);
        presenter.show();
        await advance(0);

        expect(presenter.vm.loading).toBe(true);

        const last = page([]);
        releaseOlder(last);
        await advance(0);

        expect(presenter.vm.loading).toBe(false);
        expect(presenter.vm.status).toBe("empty-unrecorded");
    });

    it("reads at most three older pages on its own, then leaves the rest to the reader", async () => {
        const hide = [noAccess("admin:u-reader")];
        const fields = [modelField("salary", hide)];
        const hiddenSave = record({ changeset: [{ path: "salary", label: "Salary" }] });
        const hiddenPage = page([hiddenSave], { cursor: "cursor-1", hasMore: true });
        const gateway = scriptedGateway([hiddenPage]);
        const presenter = createPresenter(gateway, owner);

        const shown = entry("v1", { model: { fields } });
        presenter.setEntry(shown);
        presenter.show();
        await advance(0);

        expect(gateway.execute).toHaveBeenCalledTimes(4);
        expect(presenter.vm.loading).toBe(false);
        expect(presenter.vm.hasMore).toBe(true);

        await presenter.loadMore();
        await advance(0);

        expect(gateway.execute).toHaveBeenCalledTimes(8);
    });

    it("lets a refresh retry while nothing held is visible, and shows the save it waited for", async () => {
        const hide = [noAccess("admin:u-reader")];
        const fields = [modelField("title"), modelField("salary", hide)];
        const hiddenSave = record({ changeset: [{ path: "salary", label: "Salary" }] });
        const visibleSave = record({ changeset: [{ path: "title", label: "Title" }] });
        const hiddenPage = page([hiddenSave], { cursor: "cursor-1", hasMore: true });
        const landed = page([visibleSave, hiddenSave], { cursor: "cursor-1", hasMore: true });
        // The first load and its three older pages, then two stale refresh reads.
        const gateway = scriptedGateway([
            hiddenPage,
            hiddenPage,
            hiddenPage,
            hiddenPage,
            hiddenPage,
            hiddenPage,
            landed
        ]);
        const presenter = createPresenter(gateway, owner);

        const shown = entry("v1", { model: { fields } });
        presenter.setEntry(shown);
        presenter.show();
        await advance(0);

        const saved = entry("v2", { model: { fields } });
        presenter.setEntry(saved);
        await advance(5_000);

        const refreshCalls = gateway.execute.mock.calls.slice(4);
        const cursors = refreshCalls.map(call => call[0].after);
        expect(cursors).toEqual([null, null, null]);
        const rows = presenter.vm.groups.flatMap(group => group.rows);
        expect(rows.map(row => row.fieldsLine)).toEqual(["Title"]);
        expect(presenter.vm.refreshing).toBe(false);
    });

    it("leaves a save's actor and revision out of the filter menus when it changed only hidden fields", async () => {
        const hide = [noAccess("admin:u-reader")];
        const fields = [modelField("title"), modelField("salary", hide)];
        const visibleSave = record({ changeset: [{ path: "title", label: "Title" }] });
        const hiddenSave = record({
            revision: "abc#0002",
            actor: { id: "u-2", type: "admin", displayName: "Grace" },
            changeset: [{ path: "salary", label: "Salary" }]
        });
        const gateway = scriptedGateway([page([hiddenSave, visibleSave])]);
        const presenter = createPresenter(gateway, owner);

        const shown = entry("v1", { model: { fields } });
        presenter.setEntry(shown);
        presenter.show();
        await advance(0);

        const actors = presenter.vm.actorOptions.map(option => option.id);
        const revisions = presenter.vm.revisionOptions.map(option => option.revision);
        expect(actors).toEqual(["u-1"]);
        expect(revisions).not.toContain("abc#0002");

        presenter.setActorFilter("u-1");
        await advance(0);

        const filteredActors = presenter.vm.actorOptions.map(option => option.id);
        const filteredRevisions = presenter.vm.revisionOptions.map(option => option.revision);
        expect(filteredActors).toEqual(["u-1"]);
        expect(filteredRevisions).not.toContain("abc#0002");
    });

    it("shows a field whose rule only makes it read-only", async () => {
        const readOnly: FieldAccessRule = { ...noAccess("admin:u-reader"), action: "disable" };
        const fields = [modelField("title"), modelField("salary", [readOnly])];

        const row = await openOn({ fields }, owner);

        expect(row.fieldsLine).toBe("Title and Salary");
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

/** Stands in for the CMS form: an observable entry, as the form presenter's `vm` is. */
class FormSource {
    current: ActivityPanelPresenter.Entry | null;
    /** Something else the form changes, which isn't news to the panel. */
    unrelated = 0;

    constructor(initial: ActivityPanelPresenter.Entry | null) {
        this.current = initial;
        makeAutoObservable<FormSource>(this, { current: observableRef });
    }

    read(): ActivityPanelPresenter.Entry | null {
        // A new object on every read, as a mapper over the form's `vm` builds.
        void this.unrelated;

        if (!this.current) {
            return null;
        }

        return { ...this.current };
    }

    show(next: ActivityPanelPresenter.Entry | null): void {
        this.current = next;
    }

    touch(): void {
        this.unrelated++;
    }
}

describe("following the form's entry", () => {
    it("is unavailable until the form has a saved entry", async () => {
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);
        const form = new FormSource(null);

        presenter.follow(() => form.read());

        expect(presenter.vm.available).toBe(false);

        form.show(entry("v1"));

        expect(presenter.vm.available).toBe(true);
        // Following fetches nothing: the first open does.
        expect(gateway.execute).not.toHaveBeenCalled();
    });

    it("loads the followed entry when the panel opens", async () => {
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);
        const form = new FormSource(entry("v1"));

        presenter.follow(() => form.read());
        presenter.show();
        await advance(0);

        expect(gateway.execute).toHaveBeenCalledTimes(1);
        expect(gateway.execute.mock.calls[0]![0]).toMatchObject({
            targetId: "abc",
            modelId: "article"
        });
        expect(presenter.vm.groups).toHaveLength(1);
    });

    it("doesn't read again when the form changes something other than the entry", async () => {
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);
        const form = new FormSource(entry("v1"));

        presenter.follow(() => form.read());
        presenter.show();
        await advance(0);
        form.touch();
        await advance(10_000);

        expect(gateway.execute).toHaveBeenCalledTimes(1);
    });

    it("refreshes when the form's entry is saved", async () => {
        const created = record({ id: "first" });
        const updated = record({ id: "second", timestamp: "2026-09-10T11:00:00.000Z" });
        const gateway = scriptedGateway([page([created]), page([updated, created])]);
        const presenter = createPresenter(gateway);
        const form = new FormSource(entry("v1"));

        presenter.follow(() => form.read());
        presenter.show();
        await advance(0);
        form.show(entry("v2"));
        await advance(0);

        expect(gateway.execute).toHaveBeenCalledTimes(2);
        expect(presenter.vm.groups[0]!.rows[0]!.id).toBe("second");
    });

    it("starts over on another entry, and forgets the timeline when the entry goes", async () => {
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);
        const form = new FormSource(entry("v1"));

        presenter.follow(() => form.read());
        presenter.show();
        await advance(0);
        form.show(entry("v1", { entryId: "other" }));
        await advance(0);

        expect(gateway.execute.mock.calls[1]![0]).toMatchObject({ targetId: "other" });

        form.show(null);

        expect(presenter.vm.available).toBe(false);
        expect(presenter.vm.groups).toEqual([]);
        expect(presenter.vm.loading).toBe(false);
    });

    it("stops following once disposed", async () => {
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);
        const form = new FormSource(entry("v1"));

        presenter.follow(() => form.read());
        presenter.dispose();
        form.show(entry("v2", { entryId: "other" }));
        presenter.show();
        await advance(0);

        expect(presenter.vm.available).toBe(false);
        expect(gateway.execute).not.toHaveBeenCalled();
    });
});

describe("the filter menus", () => {
    it("names the selected choice, counts rows, and says what the choices are drawn from", async () => {
        const gateway = scriptedGateway([
            page([
                record({ revision: "abc#0002" }),
                record({ revision: "abc#0002" }),
                record({
                    revision: "abc#0001",
                    actor: { id: "key-1", type: "api-key", displayName: "content-sync" }
                })
            ])
        ]);
        const presenter = createPresenter(gateway);

        await open(presenter);

        const before = presenter.vm.filterMenus;
        expect(before.revision.label).toBe("All revisions");
        expect(before.revision.set).toBe(false);
        expect(before.revision.note).toBe("2 revisions have recorded activity.");
        expect(before.revision.choices.map(choice => choice.rowsLabel)).toEqual([
            "2 rows",
            "1 row"
        ]);
        expect(before.actor.offered).toBe(true);
        expect(before.actor.note).toBe("2 people and keys have touched this entry.");

        const machine = before.actor.choices.find(choice => choice.value === "key-1");
        expect(machine?.actorKind).toBe("machine");

        presenter.setRevisionFilter("abc#0001");
        await advance(0);

        const after = presenter.vm.filterMenus.revision;
        expect(after.set).toBe(true);
        expect(after.label).toBe("Revision 1");
        expect(after.choices.find(choice => choice.selected)?.value).toBe("abc#0001");
    });
});

describe("times on a row", () => {
    it("gives a run of saves its span on hover, and a single save its moment", async () => {
        const gateway = scriptedGateway([
            page([
                record({
                    timestamp: "2026-09-10T10:20:00.000Z",
                    changeset: [{ path: "a", label: "A" }]
                }),
                record({
                    timestamp: "2026-09-10T10:10:00.000Z",
                    changeset: [{ path: "b", label: "B" }]
                })
            ])
        ]);
        const presenter = createPresenter(gateway);

        await open(presenter);

        const row = presenter.vm.groups[0]!.rows[0]!;
        expect(row.timeIsValid).toBe(true);
        expect(row.expandable).toBe(true);
        expect(row.exactTime).toContain(" — ");
        // Neither save joined a summary run, so each is a run of its own, timed by its clock.
        expect(row.runs).toHaveLength(2);
        expect(row.runs[0]!.clock).not.toBe("");
        expect(row.runs[0]!.saves[0]!.clock).not.toBe("");
    });

    it("shows a time that doesn't parse as it came", async () => {
        const gateway = scriptedGateway([page([record({ timestamp: "not a time" })])]);
        const presenter = createPresenter(gateway);

        await open(presenter);

        const row = presenter.vm.groups[0]!.rows[0]!;
        expect(row.timeIsValid).toBe(false);
        expect(row.exactTime).toBe("not a time");
        expect(row.expandable).toBe(false);
    });
});

describe("a read that supersedes another", () => {
    /**
     * Serves older pages to a read with a cursor and the scripted newest pages to the rest, so the
     * order two overlapping reads reach the gateway in doesn't matter.
     */
    const pagingGateway = (newest: Response[], older: TimelineRecordDto[]) => {
        const newestReads = scriptedGateway(newest);
        const execute = vi.fn(async (params: ListActivityRecordsGateway.Params) => {
            if (params.after) {
                return page(older);
            }

            return newestReads.execute(params);
        });

        return { execute };
    };

    it("clears the refreshing state when the reader loads older activity during a refresh", async () => {
        // The refresh is still waiting to retry when the click lands, and never comes back to
        // clear its own flag: the reload button would stay disabled for good.
        const first = record({ action: "entry.publish" });
        const older = record({ action: "entry.create" });
        const newest = page([first], { cursor: "cursor-1", hasMore: true });
        const gateway = pagingGateway([newest], [older]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        const afterSave = entry("v2");
        presenter.setEntry(afterSave);
        await advance(0);
        expect(presenter.vm.refreshing).toBe(true);

        await presenter.loadMore();

        expect(presenter.vm.refreshing).toBe(false);
        expect(presenter.vm.loadingMore).toBe(false);
        const rows = presenter.vm.groups[0]!.rows.map(row => row.action);
        expect(rows).toEqual(["entry.publish", "entry.create"]);
    });

    it("leaves load-older usable when a save supersedes it", async () => {
        // The older page's response is dropped. Left raised, `loadingMore` would make every later
        // click return early, with the button stuck on "Loading…".
        const first = record({ action: "entry.publish" });
        const saved = record({ action: "entry.unpublish", timestamp: "2026-09-12T10:00:00.000Z" });
        const older = record({ action: "entry.create", timestamp: "2026-09-09T10:00:00.000Z" });
        const gateway = pagingGateway(
            [
                page([first], { cursor: "cursor-1", hasMore: true }),
                page([saved, first], { cursor: "cursor-1", hasMore: true })
            ],
            [older]
        );
        const presenter = createPresenter(gateway);

        await open(presenter);
        const superseded = presenter.loadMore();
        const afterSave = entry("v2");
        presenter.setEntry(afterSave);
        await superseded;
        await advance(0);

        expect(presenter.vm.loadingMore).toBe(false);
        expect(presenter.vm.refreshing).toBe(false);

        await presenter.loadMore();

        const rows = presenter.vm.groups[0]!.rows.map(row => row.action);
        expect(rows).toEqual(["entry.unpublish", "entry.publish", "entry.create"]);
    });

    it("clears the loading state when a save supersedes a first load", async () => {
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        presenter.setActorFilter("u-1");
        expect(presenter.vm.loading).toBe(true);

        const afterSave = entry("v2");
        presenter.setEntry(afterSave);
        await advance(10_000);

        expect(presenter.vm.loading).toBe(false);
        expect(presenter.vm.refreshing).toBe(false);
    });
});

describe("while the panel is closed", () => {
    it("doesn't read for a save, and reads it once on reopening", async () => {
        // On DynamoDB with OpenSearch, every refresh attempt is an OpenSearch query nobody would
        // see the result of.
        const first = record({ action: "entry.create" });
        const saved = record({ action: "entry.update" });
        const gateway = scriptedGateway([page([first]), page([saved, first])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        presenter.hide();
        const afterSave = entry("v2");
        presenter.setEntry(afterSave);
        await advance(10_000);

        expect(gateway.execute).toHaveBeenCalledTimes(1);

        presenter.show();
        await advance(0);

        expect(gateway.execute).toHaveBeenCalledTimes(2);
        expect(presenter.vm.groups[0]!.rows).toHaveLength(2);
    });

    it("stops a refresh still retrying when the panel closes", async () => {
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        const afterSave = entry("v2");
        presenter.setEntry(afterSave);
        await advance(0);
        expect(gateway.execute).toHaveBeenCalledTimes(2);

        presenter.hide();
        await advance(10_000);

        expect(gateway.execute).toHaveBeenCalledTimes(2);
        expect(presenter.vm.refreshing).toBe(false);
    });

    it("stops polling for a summary, and looks once on reopening", async () => {
        const gateway = scriptedGateway([page([record({ summaryPending: true })])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        presenter.hide();
        await advance(60_000);

        expect(gateway.execute).toHaveBeenCalledTimes(1);

        presenter.show();
        await advance(0);
        expect(gateway.execute).toHaveBeenCalledTimes(2);

        // Open again, so the poll picks up where it left off.
        await advance(10_000);
        expect(gateway.execute).toHaveBeenCalledTimes(3);
    });

    it("reads nothing on reopening when it missed nothing", async () => {
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        presenter.hide();
        presenter.show();
        await advance(10_000);

        expect(gateway.execute).toHaveBeenCalledTimes(1);
    });
});

describe("rebuilding the rows", () => {
    it("keeps the rows when only the filter bar or a loading flag changes", async () => {
        const gateway = scriptedGateway([page([record()])]);
        const presenter = createPresenter(gateway);
        // Observed, as the panel's components observe it, so MobX keeps what it computed.
        const stop = autorun(() => presenter.vm);

        await open(presenter);
        const groups = presenter.vm.groups;
        presenter.toggleFilterBar();

        expect(presenter.vm.filterBar.open).toBe(true);
        expect(presenter.vm.groups).toBe(groups);
        stop();
    });

    it("keeps the rows when a summary poll brings the same records back", async () => {
        // Nearly every poll: a summary takes about a minute, and the poll looks every ten seconds.
        const gateway = scriptedGateway([page([record({ id: "rec-a", summaryPending: true })])]);
        const presenter = createPresenter(gateway);
        const stop = autorun(() => presenter.vm);

        await open(presenter);
        const groups = presenter.vm.groups;
        await advance(10_000);

        expect(gateway.execute).toHaveBeenCalledTimes(2);
        expect(presenter.vm.groups).toBe(groups);
        stop();
    });

    it("builds what a row shows once opened only when it is read, and only once", async () => {
        const disclose = vi.spyOn(RowDisclosure, "of");
        const saved = record({ changeset: [{ path: "title", label: "Title" }] });
        const gateway = scriptedGateway([page([saved])]);
        const presenter = createPresenter(gateway);

        await open(presenter);
        const row = presenter.vm.groups[0]!.rows[0]!;
        expect(disclose).not.toHaveBeenCalled();

        const runs = row.runs;
        const again = row.runs;

        expect(runs).toHaveLength(1);
        expect(again).toBe(runs);
        expect(disclose).toHaveBeenCalledTimes(1);
        disclose.mockRestore();
    });
});
