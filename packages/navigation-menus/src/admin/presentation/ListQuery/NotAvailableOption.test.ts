import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { NotAvailableOption } from "./NotAvailableOption.js";

describe("NotAvailableOption", () => {
    it("labels a kept value as not available", () => {
        expect(NotAvailableOption.label("is")).toBe("is (not available)");
    });

    it("appends each kept value the options cannot show, skipping empty and shown ones", () => {
        const options = [{ label: "Title", value: "title" }];
        expect(NotAvailableOption.appendTo(options, ["title", "", "region"])).toEqual([
            { label: "Title", value: "title" },
            { label: "region (not available)", value: "region" }
        ]);
    });
});
