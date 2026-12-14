import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { PlaceholderToken } from "./PlaceholderToken.js";

describe("PlaceholderToken", () => {
    it("is {key} for a text placeholder", () => {
        expect(PlaceholderToken.from("entry.entryId", "text").text()).toBe("{entry.entryId}");
    });

    it("is {key} for a key without a known kind", () => {
        expect(PlaceholderToken.from("slug", null).text()).toBe("{slug}");
    });

    it("carries the year format for a date placeholder", () => {
        expect(PlaceholderToken.from("entry.firstPublishedOn", "date").text()).toBe(
            "{entry.firstPublishedOn:date:YYYY}"
        );
    });
});
