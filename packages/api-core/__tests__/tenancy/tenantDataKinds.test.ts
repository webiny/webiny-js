import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import { TenantDataKinds } from "~/domain/tenancy/TenantDataKinds.js";
import { TenantDataPage } from "~/domain/tenancy/TenantDataPage.js";
import { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";

const groups = TenantDataKind.create({ id: "groups", label: "groups" });
const models = TenantDataKind.create({ id: "models", label: "models", after: [groups] });
const entries = TenantDataKind.create({ id: "entries", label: "entries", after: [models] });

describe("TenantDataKinds", () => {
    it("orders the kinds by what each one needs first", () => {
        const kinds = TenantDataKinds.from([entries, groups, models]);
        expect(kinds.inCopyOrder()).toEqual([groups, models, entries]);
    });

    it("ignores a needed kind that isn't there", () => {
        expect(TenantDataKinds.from([entries, groups]).inCopyOrder()).toEqual([entries, groups]);
    });

    it("refuses kinds that wait for each other", () => {
        const a = TenantDataKind.create({ id: "a", label: "a", after: [groups] });
        const loop = TenantDataKind.create({ id: "groups", label: "groups", after: [a] });
        expect(() => TenantDataKinds.from([a, loop]).inCopyOrder()).toThrow("a, groups");
    });

    it("finds the kinds another storage doesn't have", () => {
        const all = TenantDataKinds.from([groups, models, entries]);
        const some = TenantDataKinds.from([models]);
        expect(all.missingFrom(some).ids()).toEqual(["groups", "entries"]);
        expect(some.missingFrom(all).isEmpty()).toBe(true);
    });

    it("describes itself for messages", () => {
        expect(TenantDataKinds.from([groups, models]).describe()).toBe("groups, models");
        expect(TenantDataKinds.from([]).describe()).toBe("any data");
    });
});

describe("TenantDataPage.ofList", () => {
    const list = ["c", "a", "d", "b"].map(cursor => TenantDataRecord.single(groups, cursor, null));
    const readFrom = (after: string | null, limit: number) => {
        const page = TenantDataPage.ofList(list, { after, limit });
        return [page.records.map(record => record.cursor).join(""), page.next];
    };

    it("pages through a list in order, whatever order it's in", () => {
        expect(readFrom(null, 2)).toEqual(["ab", "b"]);
        expect(readFrom("b", 2)).toEqual(["cd", null]);
        expect(readFrom("b", 5)).toEqual(["cd", null]);
        expect(readFrom("d", 2)).toEqual(["", null]);
    });

    it("continues after a record that is gone", () => {
        expect(readFrom("bb", 1)).toEqual(["c", "c"]);
    });
});
