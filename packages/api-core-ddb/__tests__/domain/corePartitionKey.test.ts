import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CorePartitionKey } from "~/domain/CorePartitionKey.js";

describe("CorePartitionKey", () => {
    /* Stored in every project, so they can't change. */
    const keys = {
        "T#acme": CorePartitionKey.tenant("acme"),
        "T#acme#ADMIN_USER#1": CorePartitionKey.user("acme", "1"),
        "T#acme#ROLE#1": CorePartitionKey.role("acme", "1"),
        "T#acme#TEAM#1": CorePartitionKey.team("acme", "1"),
        "T#acme#API_KEY#1": CorePartitionKey.apiKey("acme", "1")
    };

    it.each(Object.entries(keys))("reads back its own tenant's only: %s", (value, key) => {
        expect(key.toString()).toBe(value);
        expect(CorePartitionKey.parse("acme", value)?.toString()).toBe(value);
        expect(CorePartitionKey.parse("acm", value)).toBeNull();
    });

    it("doesn't know other records", () => {
        expect(CorePartitionKey.parse("acme", "T#acme#ORDER#1")).toBeNull();
        expect(CorePartitionKey.parse("acme", "T#acme#ROLES")).toBeNull();
    });
});
