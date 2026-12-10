import { readdirSync } from "node:fs";
import { readFileSync } from "node:fs";
import { statSync } from "node:fs";
import { join } from "node:path";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { EntryAfterCreateEventHandler } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { EntryRevisionAfterCreateEventHandler } from "@webiny/api-headless-cms/features/contentEntry/CreateEntryRevisionFrom/index.js";
import { EntryAfterDeleteEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { EntryRevisionAfterDeleteEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntryRevision/index.js";
import { EntryAfterDeleteMultipleEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteMultipleEntries/index.js";
import { EntryAfterMoveEventHandler } from "@webiny/api-headless-cms/features/contentEntry/MoveEntry/index.js";
import { EntryAfterPublishEventHandler } from "@webiny/api-headless-cms/features/contentEntry/PublishEntry/index.js";
import { EntryAfterRepublishEventHandler } from "@webiny/api-headless-cms/features/contentEntry/RepublishEntry/index.js";
import { EntryAfterRestoreFromBinEventHandler } from "@webiny/api-headless-cms/features/contentEntry/RestoreEntryFromBin/index.js";
import { EntryAfterUnpublishEventHandler } from "@webiny/api-headless-cms/features/contentEntry/UnpublishEntry/index.js";
import { EntryAfterUpdateEventHandler } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { EntryAfterUpdateRevisionDescriptionEventHandler } from "@webiny/api-headless-cms/features/contentEntry/UpdateRevisionDescription/index.js";
import { minimalContainer } from "./minimalContainer.js";

/*
 * What capture covers, declared here and checked against the CMS source.
 *
 * The failure this guards against: a new entry write path appears upstream, publishes its own
 * event, and the activity log silently stops describing what happens to entries. Nothing breaks
 * and no other test fails. So every entry event the CMS declares must be captured below or opted
 * out with a reason. The opt-outs for before-events and error events match by pattern; an
 * after-event can only be opted out by name, so a new one always fails here and needs a decision.
 *
 * The guards read the CMS source rather than its types: a type-level check cannot see a use case
 * added without an event, and a runtime check cannot see an event nobody subscribed to.
 *
 * Write paths that publish no event at all, so no handler set could see them:
 *
 * - `ForceDeleteDecorator`: when `force` is set and the entry is already gone, it deletes through
 *   the storage operation and publishes nothing. A cleanup path for orphaned data, with no
 *   editorial activity to describe.
 * - Scheduling an entry, or cancelling a schedule, writes the scheduler's own private model. A
 *   scheduled publish running is captured as a publish.
 * - Singleton entries are written through the ordinary use cases, so they are captured by them.
 */

/** Every captured event, with the handler abstraction the activity log registers for it. */
const CAPTURED_EVENTS: Record<string, unknown> = {
    "Cms/Entry/AfterCreate": EntryAfterCreateEventHandler,
    "Cms/Entry/AfterUpdate": EntryAfterUpdateEventHandler,
    "Cms/Entry/RevisionAfterCreate": EntryRevisionAfterCreateEventHandler,
    "Cms/Entry/RevisionAfterDelete": EntryRevisionAfterDeleteEventHandler,
    "Cms/Entry/AfterPublish": EntryAfterPublishEventHandler,
    "Cms/Entry/AfterUnpublish": EntryAfterUnpublishEventHandler,
    "Cms/Entry/AfterRepublish": EntryAfterRepublishEventHandler,
    "Cms/Entry/AfterMove": EntryAfterMoveEventHandler,
    // Both trashing and permanent deletion, told apart by `permanent`.
    "Cms/Entry/AfterDelete": EntryAfterDeleteEventHandler,
    "Cms/Entry/AfterRestoreFromBin": EntryAfterRestoreFromBinEventHandler,
    "Cms/Entry/AfterDeleteMultiple": EntryAfterDeleteMultipleEventHandler,
    "Cms/Entry/AfterUpdateRevisionDescription": EntryAfterUpdateRevisionDescriptionEventHandler
};

interface OptOutRule {
    matches: (eventType: string) => boolean;
    label: string;
    reason: string;
}

const OPT_OUT_RULES: OptOutRule[] = [
    {
        matches: eventType => /\/(Before[A-Za-z]+|RevisionBefore[A-Za-z]+)$/.test(eventType),
        label: "before-events",
        reason:
            "A record describes what happened. Recording before an operation would write records " +
            "for writes that then failed, and the after-event carries the same payload."
    },
    {
        matches: eventType => /Error$/.test(eventType),
        label: "error-events",
        reason:
            "A failed write changed nothing, so it is not activity. Failures belong in logs and " +
            "monitoring, not on a timeline of changes that never landed."
    },
    {
        // Named exactly: a pattern here would silence the next after-event the CMS adds.
        matches: eventType => eventType === "Cms/Entry/AfterDuplicate",
        label: "entry duplication",
        reason:
            "Duplicating creates the copy through the create use case, so the copy's timeline " +
            "opens with its creation. Recording the duplicate event too would put a second row on " +
            "it for one act, and duplicating changes nothing about the source entry."
    },
    {
        matches: eventType => eventType === "Cms/Entry/AfterUpdateSystem",
        label: "entry system state",
        reason:
            "Updates only `system.*` keys that features such as workflows keep on an entry: no " +
            "field value and no editorial act. Review transitions are their own events."
    }
];

const CONTENT_ENTRY_DIR = join(
    import.meta.dirname,
    "../../../../../api-headless-cms/src/features/contentEntry"
);

/** The entry write use cases: the directories that declare entry events. */
const WRITE_USE_CASES = [
    "CreateEntry",
    "UpdateEntry",
    "CreateEntryRevisionFrom",
    "DeleteEntryRevision",
    "PublishEntry",
    "UnpublishEntry",
    "RepublishEntry",
    "MoveEntry",
    "DeleteEntry",
    "RestoreEntryFromBin",
    "DeleteMultipleEntries",
    "UpdateRevisionDescription",
    "DuplicateEntry",
    "UpdateEntrySystem"
];

const EVENT_TYPE = /eventType\s*=\s*"(Cms\/Entry\/[^"]+)"/g;

const listFeatureDirs = (): string[] => {
    return readdirSync(CONTENT_ENTRY_DIR).filter(name => {
        return statSync(join(CONTENT_ENTRY_DIR, name)).isDirectory();
    });
};

const readAllSource = (dir: string): string => {
    const parts: string[] = [];

    const walk = (current: string): void => {
        for (const name of readdirSync(current)) {
            const path = join(current, name);

            if (statSync(path).isDirectory()) {
                if (name !== "__tests__") {
                    walk(path);
                }
                continue;
            }

            if (name.endsWith(".ts")) {
                parts.push(readFileSync(path, "utf8"));
            }
        }
    };

    walk(dir);

    return parts.join("\n");
};

const declaredEventTypes = (): string[] => {
    const types = new Set<string>();

    for (const dir of listFeatureDirs()) {
        const source = readAllSource(join(CONTENT_ENTRY_DIR, dir));
        for (const match of source.matchAll(EVENT_TYPE)) {
            types.add(match[1]!);
        }
    }

    return [...types].sort();
};

const optOutFor = (eventType: string) => OPT_OUT_RULES.find(rule => rule.matches(eventType));

const isCaptured = (eventType: string) => Object.hasOwn(CAPTURED_EVENTS, eventType);

describe("the scan itself", () => {
    it("finds the CMS content entry features, so the guards cannot pass vacuously", () => {
        const dirs = listFeatureDirs();

        expect(dirs.length).toBeGreaterThan(10);
        expect(dirs).toContain("UpdateEntry");
    });

    it("finds a plausible number of declared events", () => {
        expect(declaredEventTypes().length).toBeGreaterThan(20);
    });
});

describe("guard 1: every entry write use case publishes an event", () => {
    it.each(WRITE_USE_CASES)("%s declares and publishes entry events", useCase => {
        const source = readAllSource(join(CONTENT_ENTRY_DIR, useCase));

        expect(source).toMatch(/eventType\s*=\s*"Cms\/Entry\//);
        // Declaring an event class is not publishing one.
        expect(source).toMatch(/eventPublisher\.publish\(/);
    });

    it("names every feature directory that declares an entry event", () => {
        // A directory declaring entry events that is not listed is a write path nobody has
        // considered. Failing here forces the decision.
        const declaring = listFeatureDirs().filter(dir => {
            return /eventType\s*=\s*"Cms\/Entry\//.test(
                readAllSource(join(CONTENT_ENTRY_DIR, dir))
            );
        });

        expect(declaring.sort()).toEqual([...WRITE_USE_CASES].sort());
    });
});

describe("guard 2: every entry event is captured or opted out", () => {
    const eventTypes = declaredEventTypes();

    it.each(eventTypes)("%s is captured or opted out, not both", eventType => {
        const optedOut = optOutFor(eventType) !== undefined;

        expect(
            isCaptured(eventType) !== optedOut,
            `"${eventType}" must be either captured or opted out. If it is a new after-event, add ` +
                `a handler and list it in CAPTURED_EVENTS. Do not widen an opt-out to silence this.`
        ).toBe(true);
    });

    it("has no stale entries in CAPTURED_EVENTS", () => {
        // A renamed or removed event would otherwise leave an entry that reads as coverage.
        expect(Object.keys(CAPTURED_EVENTS).filter(type => !eventTypes.includes(type))).toEqual([]);
    });

    it("captures every after-event that is not opted out by name", () => {
        const afterEvents = eventTypes.filter(type => {
            return /After/.test(type) && optOutFor(type) === undefined;
        });

        expect(Object.keys(CAPTURED_EVENTS).sort()).toEqual(afterEvents.sort());
    });

    it("gives every opt-out a reason", () => {
        for (const rule of OPT_OUT_RULES) {
            expect(rule.reason.length).toBeGreaterThan(40);
            expect(rule.label).toBeTruthy();
        }
    });

    it.each(Object.keys(CAPTURED_EVENTS))("%s has a handler registered", eventType => {
        // The declaration above is only coverage if the extension really registers the handler.
        const container = minimalContainer();
        const handlers = container.resolveAll(CAPTURED_EVENTS[eventType] as never);

        expect(handlers.length).toBeGreaterThan(0);
    });
});
