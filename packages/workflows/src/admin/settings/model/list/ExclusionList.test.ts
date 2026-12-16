// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createExclusion } from "~/admin/settings/testing/settingsFixtures.js";
import { ExclusionList } from "./ExclusionList.js";

const NOW = Date.parse("2026-10-20T12:00:00.000Z");

const untilRemoved = createExclusion({ userId: "user-1", endsOn: null });
const future = createExclusion({ userId: "user-2", endsOn: "2026-10-20T21:59:59.999Z" });
const past = createExclusion({ userId: "user-3", endsOn: "2026-10-19T21:59:59.999Z" });
const endsNow = createExclusion({ userId: "user-4", endsOn: "2026-10-20T12:00:00.000Z" });

const LIST = [untilRemoved, future, past, endsNow];

describe("ExclusionList#filter", () => {
    it("keeps the active entries on the Active tab, in order", () => {
        const result = ExclusionList.from(LIST).filter({ tab: "active", now: NOW }).toArray();

        expect(result).toEqual([untilRemoved, future]);
    });

    it("keeps the expired entries on the Expired tab, an end at now included", () => {
        const result = ExclusionList.from(LIST).filter({ tab: "expired", now: NOW }).toArray();

        expect(result).toEqual([past, endsNow]);
    });

    it("keeps every entry on the All tab", () => {
        const result = ExclusionList.from(LIST).filter({ tab: "all", now: NOW }).toArray();

        expect(result).toEqual(LIST);
    });
});

const NO_EXCLUSIONS = {
    title: "No exclusions",
    text: "Everyone in the reviewing teams can be assigned automatically.",
    showAdd: true,
    showClearSearch: false
};

const NO_EXPIRED_EXCLUSIONS = {
    title: "No expired exclusions",
    text: "Exclusions move here after their end date.",
    showAdd: false,
    showClearSearch: false
};

describe("ExclusionList#emptyState", () => {
    it("says No exclusions with Add on an empty Active or All tab, whatever the list holds", () => {
        expect(ExclusionList.emptyState({ total: 0, tab: "active", search: "" })).toEqual(
            NO_EXCLUSIONS
        );
        expect(ExclusionList.emptyState({ total: 0, tab: "all", search: "" })).toEqual(
            NO_EXCLUSIONS
        );
        expect(ExclusionList.emptyState({ total: 3, tab: "active", search: "" })).toEqual(
            NO_EXCLUSIONS
        );
        expect(ExclusionList.emptyState({ total: 3, tab: "all", search: "" })).toEqual(
            NO_EXCLUSIONS
        );
    });

    it("says No expired exclusions without Add on an empty Expired tab", () => {
        expect(ExclusionList.emptyState({ total: 3, tab: "expired", search: "" })).toEqual(
            NO_EXPIRED_EXCLUSIONS
        );
        expect(ExclusionList.emptyState({ total: 0, tab: "expired", search: "" })).toEqual(
            NO_EXPIRED_EXCLUSIONS
        );
    });

    it("says No one matches the query without text or Add, with Clear search, on any tab", () => {
        const expected = {
            title: "No one matches \u201cana\u201d",
            text: null,
            showAdd: false,
            showClearSearch: true
        };

        expect(ExclusionList.emptyState({ total: 3, tab: "active", search: "ana" })).toEqual(
            expected
        );
        expect(ExclusionList.emptyState({ total: 3, tab: "expired", search: "ana" })).toEqual(
            expected
        );
        expect(ExclusionList.emptyState({ total: 3, tab: "all", search: "ana" })).toEqual(expected);
    });

    it("says No exclusions, not No one matches, when there is nothing to search", () => {
        expect(ExclusionList.emptyState({ total: 0, tab: "active", search: "ana" })).toEqual(
            NO_EXCLUSIONS
        );
    });
});

describe("ExclusionList#normaliseReason", () => {
    it("trims the reason and keeps the whitespace inside it", () => {
        expect(ExclusionList.normaliseReason("  On  leave \n")).toBe("On  leave");
    });

    it("is null for an empty reason and for whitespace only", () => {
        expect(ExclusionList.normaliseReason("")).toBeNull();
        expect(ExclusionList.normaliseReason("   \n\t  ")).toBeNull();
    });

    it("keeps a reason of exactly 500 characters", () => {
        const reason = "a".repeat(500);

        expect(ExclusionList.normaliseReason(reason)).toBe(reason);
    });

    it("cuts a longer reason to 500 characters after trimming", () => {
        const long = "b".repeat(600);
        const padded = `   ${long}   `;

        const result = ExclusionList.normaliseReason(padded);

        expect(result).toBe("b".repeat(500));
        expect(result?.length).toBe(500);
    });
});

const first = createExclusion({ userId: "user-1", reason: "On leave" });
const second = createExclusion({ userId: "user-2", endsOn: "2020-01-01T00:00:00.000Z" });
const third = createExclusion({ userId: "user-3" });

describe("ExclusionList#remove", () => {
    it("drops only the user's entry and keeps every other entry and its order", () => {
        const result = ExclusionList.from([first, second, third]).remove("user-2").toArray();

        expect(result).toEqual([first, third]);
        expect(result[0]).toBe(first);
        expect(result[1]).toBe(third);
    });

    it("keeps an expired entry of another user", () => {
        const result = ExclusionList.from([first, second]).remove("user-1").toArray();

        expect(result).toEqual([second]);
        expect(result[0]).toBe(second);
    });

    it("returns an equal new list for a user who is not in it", () => {
        const list = [first, second];

        const result = ExclusionList.from(list).remove("user-9").toArray();

        expect(result).toEqual(list);
        expect(result).not.toBe(list);
    });

    it("does not change the given list", () => {
        const list = [first, second];

        ExclusionList.from(list).remove("user-1").toArray();

        expect(list).toEqual([first, second]);
    });
});

describe("ExclusionList#search", () => {
    const ana = createExclusion({ userId: "user-1" });
    const ben = createExclusion({ userId: "user-2" });
    const LIST = [ana, ben];
    const LABELS = new Map([
        ["user-1", "Ana Kovač"],
        ["user-2", "Ben Babić"]
    ]);

    it("keeps every row for a blank search", () => {
        expect(ExclusionList.from(LIST).search(LABELS, "").toArray()).toEqual(LIST);
        expect(ExclusionList.from(LIST).search(LABELS, "   ").toArray()).toEqual(LIST);
    });

    it("matches the display name, ignoring case", () => {
        expect(ExclusionList.from(LIST).search(LABELS, "BEN").toArray()).toEqual([ben]);
        expect(ExclusionList.from(LIST).search(LABELS, " kov ").toArray()).toEqual([ana]);
    });

    it("returns nothing when no name matches", () => {
        expect(ExclusionList.from(LIST).search(LABELS, "zed").toArray()).toEqual([]);
    });
});

describe("ExclusionList#sort", () => {
    it("sorts by the name label, ignoring case", () => {
        const list = [
            createExclusion({ userId: "user-c" }),
            createExclusion({ userId: "user-a" }),
            createExclusion({ userId: "user-b" })
        ];
        const labels = new Map([
            ["user-a", "bea Novak"],
            ["user-b", "Cedo Ilić"],
            ["user-c", "Ana Kovač"]
        ]);

        const result = ExclusionList.from(list).sort(labels).toArray();

        const ids = result.map(exclusion => exclusion.userId);
        expect(ids).toEqual(["user-c", "user-a", "user-b"]);
    });

    it("breaks a tie of equal labels by user id, deleted users included", () => {
        const list = [
            createExclusion({ userId: "user-z" }),
            createExclusion({ userId: "user-y" }),
            createExclusion({ userId: "user-x" })
        ];
        const labels = new Map([
            ["user-z", "Deleted user"],
            ["user-y", "Deleted user"],
            ["user-x", "deleted user"]
        ]);

        const result = ExclusionList.from(list).sort(labels).toArray();

        const ids = result.map(exclusion => exclusion.userId);
        expect(ids).toEqual(["user-x", "user-y", "user-z"]);
    });

    it("sorts a user without a known label by the raw user id", () => {
        const list = [
            createExclusion({ userId: "b-raw-id" }),
            createExclusion({ userId: "user-1" })
        ];
        const labels = new Map([["user-1", "Ana"]]);

        const result = ExclusionList.from(list).sort(labels).toArray();

        const ids = result.map(exclusion => exclusion.userId);
        expect(ids).toEqual(["user-1", "b-raw-id"]);
    });

    it("returns a new list and leaves the given one as it was", () => {
        const first = createExclusion({ userId: "user-b" });
        const second = createExclusion({ userId: "user-a" });
        const list = [first, second];
        const labels = new Map([
            ["user-a", "Ana"],
            ["user-b", "Bea"]
        ]);

        const result = ExclusionList.from(list).sort(labels).toArray();

        expect(result).not.toBe(list);
        expect(result[0]).toBe(second);
        expect(list[0]).toBe(first);
    });
});

describe("ExclusionList#upsert", () => {
    const first = createExclusion({ userId: "user-1", reason: "On leave" });
    const second = createExclusion({ userId: "user-2", endsOn: "2020-01-01T00:00:00.000Z" });
    const third = createExclusion({ userId: "user-3" });

    it("appends a new user's entry and keeps every other entry and its order", () => {
        const list = [first, second];
        const added = createExclusion({ userId: "user-9", reason: "Busy" });

        const result = ExclusionList.from(list).upsert(added).toArray();

        expect(result).toEqual([first, second, added]);
        expect(result[0]).toBe(first);
        expect(result[1]).toBe(second);
        expect(result[2]).toBe(added);
    });

    it("replaces the entry with the same user in place and keeps every other entry", () => {
        const list = [first, second, third];
        const edited = createExclusion({ userId: "user-2", reason: "Back on Monday" });

        const result = ExclusionList.from(list).upsert(edited).toArray();

        expect(result).toEqual([first, edited, third]);
        expect(result[0]).toBe(first);
        expect(result[1]).toBe(edited);
        expect(result[2]).toBe(third);
    });

    it("does not change the given list", () => {
        const list = [first, second];
        const edited = createExclusion({ userId: "user-1", reason: "Changed" });

        const result = ExclusionList.from(list).upsert(edited).toArray();

        expect(result).not.toBe(list);
        expect(list).toEqual([first, second]);
        expect(list[0]).toBe(first);
    });

    it("adds to an empty list", () => {
        expect(ExclusionList.from([]).upsert(first).toArray()).toEqual([first]);
    });
});
