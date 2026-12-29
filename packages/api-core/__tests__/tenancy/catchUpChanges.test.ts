import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CatchUpChanges } from "~/domain/tenancy/CatchUpChanges.js";

const none = { added: 0, changed: 0, deleted: 0, conflicts: 0 };

describe("CatchUpChanges", () => {
    it("is empty when nothing was carried over, whatever is in conflict", () => {
        expect(CatchUpChanges.from({}).isEmpty()).toBe(true);
        expect(CatchUpChanges.from({ users: { ...none, conflicts: 2 } }).isEmpty()).toBe(true);
    });

    it.each(["added", "changed", "deleted"])("has the kinds with records that were %s", change => {
        const changes = CatchUpChanges.from({
            users: { ...none, conflicts: 2 },
            groups: { ...none, [change]: 1 }
        });

        expect(changes.isEmpty()).toBe(false);
        expect(changes.listChangedKinds()).toEqual([
            { kind: "groups", added: 0, changed: 0, deleted: 0, [change]: 1 }
        ]);
    });
});
