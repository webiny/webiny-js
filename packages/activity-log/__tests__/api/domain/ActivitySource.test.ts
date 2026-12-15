import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ActivitySource } from "~/api/domain/ActivitySource.js";

describe("ActivitySource", () => {
    it("renders the stored formats", () => {
        expect(ActivitySource.system().toString()).toBe("system");
        expect(ActivitySource.identity("api-key").toString()).toBe("api-key");
        expect(ActivitySource.task("hcmsBulkListPublishEntries").toString()).toBe(
            "task:hcmsBulkListPublishEntries"
        );
        expect(ActivitySource.task(undefined).toString()).toBe("task");
    });

    it("treats only a person in the admin as interactive", () => {
        expect(ActivitySource.identity("admin").isInteractive()).toBe(true);
        expect(ActivitySource.from("admin").isInteractive()).toBe(true);
        expect(ActivitySource.identity("api-key").isInteractive()).toBe(false);
        expect(ActivitySource.system().isInteractive()).toBe(false);
        expect(ActivitySource.task("hcmsBulkProcessEntries").isInteractive()).toBe(false);
    });
});
