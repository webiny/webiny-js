import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { RevisionId } from "~/shared/review/RevisionId.js";

describe("RevisionId", () => {
    describe("isValid", () => {
        it("accepts an entry id with a numeric version of at least 1", () => {
            expect(RevisionId.isValid("a#1")).toBe(true);
            expect(RevisionId.isValid("entry-1#0003")).toBe(true);
        });

        it("rejects a missing, zero or non-numeric version and an empty entry id", () => {
            expect(RevisionId.isValid("a")).toBe(false);
            expect(RevisionId.isValid("a#0")).toBe(false);
            expect(RevisionId.isValid("a#x")).toBe(false);
            expect(RevisionId.isValid("#1")).toBe(false);
            expect(RevisionId.isValid("a#1#2")).toBe(false);
        });
    });

    describe("targetId", () => {
        it("returns the part before the version", () => {
            expect(RevisionId.from("entry-1#0003").targetId).toBe("entry-1");
            expect(RevisionId.from("a#x").targetId).toBe("a");
            expect(RevisionId.from("a#0").targetId).toBe("a");
        });

        it("returns an id without a version unchanged", () => {
            expect(RevisionId.from("entry-1").targetId).toBe("entry-1");
        });
    });

    describe("displayNumber", () => {
        it("strips the leading zeros of the version", () => {
            expect(RevisionId.from("entry-1#0003").displayNumber()).toBe("3");
            expect(RevisionId.from("entry-1#0012").displayNumber()).toBe("12");
            expect(RevisionId.from("a#1").displayNumber()).toBe("1");
        });

        it("returns null without a version or with a non-numeric one", () => {
            expect(RevisionId.from("a").displayNumber()).toBeNull();
            expect(RevisionId.from("a#x").displayNumber()).toBeNull();
            expect(RevisionId.from("entry-1#abc").displayNumber()).toBeNull();
        });
    });
});
