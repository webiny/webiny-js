import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { MenuRevisionItem } from "~/admin/domain/MenuRevisionItem.js";
import { RevisionRowStatus } from "./RevisionRowStatus.js";
import type { RevisionRowFlags } from "./RevisionRowStatus.js";

const item = (status: string): MenuRevisionItem => ({
    id: "main#0001",
    version: 1,
    status,
    savedOn: "2026-12-04T10:00:00.000Z",
    savedBy: null,
    bySync: false
});

const flags = (overrides: Partial<RevisionRowFlags> = {}): RevisionRowFlags => ({
    isLatest: false,
    isPublished: false,
    isCurrent: false,
    ...overrides
});

describe("RevisionRowStatus", () => {
    it("tags the published revision Live", () => {
        const status = RevisionRowStatus.from(item("published"), flags({ isPublished: true }));

        expect(status.tag).toEqual({ text: "Live", variant: "success-light" });
        expect(status.publishAction).toBeNull();
    });

    it("tags a revision that was live before Unpublished and offers rollback", () => {
        const status = RevisionRowStatus.from(item("unpublished"), flags());

        expect(status.tag).toEqual({ text: "Unpublished", variant: "neutral-light" });
        expect(status.publishAction).toBe("rollback");
    });

    it("tags a never-live revision Draft and offers nothing on an older one", () => {
        const status = RevisionRowStatus.from(item("draft"), flags());

        expect(status.tag).toEqual({ text: "Draft", variant: "neutral-muted" });
        expect(status.publishAction).toBeNull();
    });

    it("offers publish on the latest revision when it is not the current one", () => {
        const status = RevisionRowStatus.from(item("draft"), flags({ isLatest: true }));

        expect(status.publishAction).toBe("publish");
    });

    it("offers nothing on the current revision", () => {
        const latest = RevisionRowStatus.from(
            item("draft"),
            flags({ isLatest: true, isCurrent: true })
        );
        const older = RevisionRowStatus.from(item("unpublished"), flags({ isCurrent: true }));

        expect(latest.publishAction).toBeNull();
        expect(older.publishAction).toBeNull();
    });
});
