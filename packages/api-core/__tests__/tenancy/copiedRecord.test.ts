import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CatchUpConflict } from "~/domain/tenancy/CatchUpConflict.js";
import { CopiedRecord } from "~/domain/tenancy/CopiedRecord.js";
import { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";

const now = new Date("2026-01-02T03:04:05.000Z");
const PAST = "2026-01-02T03:04:04.000Z";
const FUTURE = "2026-01-02T03:04:06.000Z";

/* The fingerprints of three versions of a record. */
const [OLD, NEW, OTHER] = ["old", "new", "other"];

describe("CopiedRecord", () => {
    const copied = CopiedRecord.copied("a", OLD, null);
    const unknown = CopiedRecord.unknown("a");

    it.each([
        ["changed on the old storage", copied, NEW, OLD, "apply"],
        ["deleted on the old storage", copied, null, OLD, "apply"],
        ["added on the old storage", unknown, NEW, null, "apply"],
        ["changed to the same on both", copied, NEW, NEW, "agrees"],
        ["deleted on both", copied, null, null, "agrees"],
        ["changed on both", copied, NEW, OTHER, "conflict"],
        ["added on both", unknown, NEW, OTHER, "conflict"],
        ["deleted on the old storage and changed on the new one", copied, null, OTHER, "conflict"],
        ["changed on the old storage and deleted on the new one", copied, NEW, null, "conflict"]
    ])("decides about a record that was %s", (_, record, source, current, decision) => {
        expect(record.decide(source, current, now)).toBe(decision);
    });

    it("explains why what needs a record that isn't here can't be stored", () => {
        // The new storage deleted it.
        expect(copied.explainAbsence()).toBe("needsDeleted");
        expect(copied.refuse(NEW, 1, "deletedInTarget").explainAbsence()).toBe("needsDeleted");
        // The move couldn't store it, or not yet.
        expect(unknown.refuse(NEW, 1, "taken", "slug").explainAbsence()).toBe("needsRefused");
        expect(unknown.postpone(NEW).explainAbsence()).toBe("needsRefused");
        // The old storage doesn't have it either.
        expect(copied.apply(null, null, 1).explainAbsence()).toBeNull();
        expect(unknown.explainAbsence()).toBeNull();
    });

    it("follows the old storage again after it deleted a record", () => {
        const deleted = copied.apply(null, null, 1);
        expect(deleted.toData()).toMatchObject({ change: "deleted", seenIn: 1, changedIn: 1 });
        expect(deleted.isUnchangedInSource(null, true, now)).toBe(true);
        expect(deleted.decide(NEW, null, now)).toBe("apply");
        expect(deleted.apply(NEW, null, 2).toData()).toMatchObject({ change: "added" });
        expect(deleted.decide(NEW, OTHER, now)).toBe("conflict");
    });

    it("doesn't take a record that expired for one that was deleted", () => {
        const expired = CopiedRecord.copied("a", OLD, PAST);
        expect(expired.isUnchangedInSource(null, true, now)).toBe(true);
        // It's still there, but it isn't moved any more.
        expect(expired.isUnchangedInSource(NEW, true, now)).toBe(true);
        expect(expired.isUnchangedInSource(NEW, false, now)).toBe(false);
        // Its expiry was moved on the old storage, and the new one has deleted it by itself.
        expect(expired.decide(NEW, null, now)).toBe("apply");

        const live = CopiedRecord.copied("a", OLD, FUTURE);
        expect(live.isUnchangedInSource(null, true, now)).toBe(false);
        expect(live.decide(NEW, null, now)).toBe("conflict");
        expect(copied.isUnchangedInSource(null, true, now)).toBe(false);
    });

    it("tells what the move wrote from what was changed since, also after the move rewrote it", () => {
        expect(copied.isAsWritten(OLD)).toBe(true);
        expect(copied.isAsWritten(OTHER)).toBe(false);
        expect(copied.isAsWritten(null)).toBe(false);

        const rewritten = copied.rewrite(NEW);
        expect(rewritten.isAsWritten(NEW)).toBe(true);
        expect(rewritten.isUnchangedInSource(OLD, false, now)).toBe(true);
        expect(rewritten.decide(OTHER, NEW, now)).toBe("apply");
        expect(rewritten.decide(OTHER, OLD, now)).toBe("conflict");
    });

    it("remembers a conflict until the old storage changes the record again", () => {
        const refused = copied.refuse(NEW, 3, "taken", "slug");
        expect(refused.toData()).toMatchObject({
            source: NEW,
            target: OLD,
            change: "conflict",
            conflict: "taken",
            conflictField: "slug"
        });
        expect(refused.isUnchangedInSource(NEW, false, now)).toBe(true);

        // By then the new storage has what the move wrote there.
        expect(refused.decide(OTHER, OLD, now)).toBe("apply");
        expect(refused.apply(OTHER, null, 4).toData()).toMatchObject({
            target: OTHER,
            change: "changed",
            conflict: null,
            conflictField: null
        });
        expect(refused.agree(OTHER, null, 4).toData()).toMatchObject({
            change: null,
            conflict: null
        });
    });

    it("tries a record again that was postponed, until it's stored or gone", () => {
        const postponed = unknown.postpone(NEW);
        // A round looks for what has a source and wasn't seen.
        expect(postponed.toData()).toMatchObject({
            source: NEW,
            target: null,
            seenIn: 0,
            changedIn: null,
            change: "postponed"
        });
        expect(postponed.isUnchangedInSource(NEW, false, now)).toBe(false);
        expect(postponed.isUnchangedInSource(null, true, now)).toBe(false);
        expect(postponed.decide(NEW, null, now)).toBe("apply");
        expect(postponed.decide(null, null, now)).toBe("agrees");
        const added = postponed.apply(NEW, null, 1);
        expect(added.toData()).toMatchObject({ change: "added", seenIn: 1 });
        expect(added.isUnchangedInSource(NEW, false, now)).toBe(true);
        // The round finds this one again by the note it has.
        expect(copied.postpone(NEW)).toBe(copied);
    });

    it("tries a conflict again that nobody on the new storage has caused", () => {
        const isTriedAgain = (record: CopiedRecord) => !record.isUnchangedInSource(NEW, false, now);
        expect(isTriedAgain(unknown.refuse(NEW, 1, "insideItself"))).toBe(true);
        expect(isTriedAgain(unknown.refuse(NEW, 1, "needsRefused"))).toBe(true);
        expect(isTriedAgain(copied.refuse(NEW, 1, "needsRefused"))).toBe(true);
        // Both storages moved it.
        expect(isTriedAgain(copied.refuse(NEW, 1, "insideItself"))).toBe(false);
        expect(isTriedAgain(unknown.refuse(NEW, 1, "needsDeleted"))).toBe(false);
    });

    it("leaves out the conflicts of a kind that the storages no longer have", () => {
        const kind = TenantDataKind.create({ id: "keys", label: "keys" });
        const conflict = { key: "a", reason: "changedInBoth" as const, field: null };
        const conflicts = CatchUpConflict.fromSummary(
            [
                { ...conflict, kind: "gone" },
                { ...conflict, kind: "keys" }
            ],
            [kind]
        );
        expect(conflicts.map(({ message }) => message)).toEqual([
            `one of the keys was changed on both storages: "a"`
        ]);
    });

    it("explains a conflict", () => {
        expect(copied.explainConflict(null, OTHER)).toBe("deletedInSource");
        expect(copied.explainConflict(NEW, null)).toBe("deletedInTarget");
        expect(copied.explainConflict(NEW, OTHER)).toBe("changedInBoth");

        const kind = TenantDataKind.create({ id: "keys", label: "keys" });
        const conflict = CatchUpConflict.create({ kind, key: "a", reason: "taken", field: "slug" });
        expect(conflict.toData()).toEqual({
            kind: "keys",
            key: "a",
            reason: "taken",
            field: "slug",
            message: `one of the keys has the slug of another record on the new storage: "a"`
        });
    });
});
