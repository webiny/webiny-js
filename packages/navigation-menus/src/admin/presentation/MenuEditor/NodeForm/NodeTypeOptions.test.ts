import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { NodeTypeOption } from "./abstractions.js";
import { NodeTypeOptions } from "./NodeTypeOptions.js";

const OPTIONS: NodeTypeOption[] = [
    { value: "external", label: "Link", group: "Basic" },
    { value: "wbPage", label: "Page", group: "Website Builder" },
    { value: "group", label: "Group", group: "Basic" }
];

describe("NodeTypeOptions", () => {
    it("groups the options in the order the groups first appear", () => {
        expect(NodeTypeOptions.grouped(OPTIONS)).toEqual([
            {
                label: "Basic",
                options: [
                    { label: "Link", value: "external" },
                    { label: "Group", value: "group" }
                ]
            },
            { label: "Website Builder", options: [{ label: "Page", value: "wbPage" }] }
        ]);
    });

    it("names the group of a type outside the basic group", () => {
        expect(NodeTypeOptions.providedBy(OPTIONS, "wbPage")).toBe("Provided by Website Builder");
        expect(NodeTypeOptions.providedBy(OPTIONS, "external")).toBeUndefined();
        expect(NodeTypeOptions.providedBy(OPTIONS, "missing")).toBeUndefined();
    });
});
