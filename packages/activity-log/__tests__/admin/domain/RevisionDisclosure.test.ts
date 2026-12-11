import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { RevisionDisclosure } from "~/admin/domain/RevisionDisclosure.js";
import type { DisclosableRevision } from "~/admin/domain/RevisionDisclosure.js";

const group = (revision: string, isCurrent = false): DisclosableRevision => ({
    revision,
    isCurrent
});

// Newest first, which is the order `TimelineGroup.byRevision` hands them over in.
const history = (): DisclosableRevision[] => [
    group("abc#0004"),
    group("abc#0003", true),
    group("abc#0002"),
    group("abc#0001")
];

// The revisions a disclosure opens, in the order the groups list them.
const openRevisions = (
    disclosure: RevisionDisclosure,
    groups: readonly DisclosableRevision[]
): string[] => {
    const open = groups.filter(candidate => disclosure.isOpen(candidate.revision));
    return open.map(candidate => candidate.revision);
};

describe("which revisions open by default", () => {
    it("opens the current revision and nothing else", () => {
        const groups = history();

        const disclosure = RevisionDisclosure.of(groups, false);

        expect(openRevisions(disclosure, groups)).toEqual(["abc#0003"]);
    });

    it("opens the newest revision when none is current", () => {
        /*
         * `isCurrent` comes from the entry form, so it is absent while the form is still loading
         * and can miss entirely for a revision that has activity but no longer exists. Falling
         * through to nothing would leave a panel of headers with no way to tell it had loaded.
         */
        const groups = [group("abc#0004"), group("abc#0003"), group("abc#0002")];

        const disclosure = RevisionDisclosure.of(groups, false);

        expect(openRevisions(disclosure, groups)).toEqual(["abc#0004"]);
    });

    it("opens every revision while a filter is narrowing the timeline", () => {
        const groups = history();

        const disclosure = RevisionDisclosure.of(groups, true);

        expect(openRevisions(disclosure, groups)).toEqual([
            "abc#0004",
            "abc#0003",
            "abc#0002",
            "abc#0001"
        ]);
    });

    it("opens nothing when there is nothing to open", () => {
        const unfiltered = RevisionDisclosure.of([], false);
        const filtered = RevisionDisclosure.of([], true);

        expect(unfiltered.isOpen("abc#0001")).toBe(false);
        expect(filtered.isOpen("abc#0001")).toBe(false);
    });
});

describe("a revision the reader has clicked", () => {
    it("follows the default until the reader chooses otherwise", () => {
        const groups = history();

        const disclosure = RevisionDisclosure.of(groups, false, {});

        expect(disclosure.isOpen("abc#0003")).toBe(true);
        expect(disclosure.isOpen("abc#0001")).toBe(false);
    });

    it("lets a choice override the default in both directions", () => {
        const groups = history();

        const closed = RevisionDisclosure.of(groups, false, { "abc#0003": false });
        const opened = RevisionDisclosure.of(groups, false, { "abc#0001": true });

        expect(closed.isOpen("abc#0003")).toBe(false);
        expect(opened.isOpen("abc#0001")).toBe(true);
    });

    it("leaves a revision it has no choice for on the default", () => {
        /*
         * The case this exists for: a refresh brings back a revision nobody has clicked. Reading
         * it off a neighbour's state, or off "has anything been clicked yet", would open a new
         * revision's worth of rows the reader never asked for.
         */
        const groups = history();
        const overrides = { "abc#0004": true, "abc#0002": true };

        const disclosure = RevisionDisclosure.of(groups, false, overrides);

        expect(disclosure.isOpen("abc#0001")).toBe(false);
        expect(disclosure.isOpen("abc#0003")).toBe(true);
    });

    it("flips a revision from its current state when the reader clicks it", () => {
        // A click records only the revision clicked, so every other revision stays on its default.
        const groups = history();
        const disclosure = RevisionDisclosure.of(groups, false, { "abc#0004": true });

        const closedCurrent = disclosure.toggled("abc#0003");
        const closedClicked = disclosure.toggled("abc#0004");

        expect(closedCurrent).toEqual({ "abc#0004": true, "abc#0003": false });
        expect(closedClicked).toEqual({ "abc#0004": false });
    });
});
