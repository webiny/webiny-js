import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createTestContainer } from "~tests/helpers/createTestContainer";
import { CmsEntryOpenSearchValueSearchRegistry } from "@webiny/api-headless-cms-utils-os/features/CmsEntryOpenSearchValueSearch";
import type { CmsEntryOpenSearchValueSearch } from "@webiny/api-headless-cms-utils-os/features/CmsEntryOpenSearchValueSearch";

const container = createTestContainer();
const registry = container.resolve(CmsEntryOpenSearchValueSearchRegistry);

const timeField = {
    settings: {
        type: "time"
    }
};

const notTimeField = {
    settings: {
        type: "date"
    }
};

describe("timeSearch", () => {
    const search = registry.get("datetime")!;

    const correctValues = [
        ["01:02:03", 3723],
        ["13:45:55", 49555],
        ["23:59:59", 86399]
    ];
    it.each(correctValues)("should transform value correctly", (value, expected) => {
        const result = search.transform({
            field: timeField,
            value
        } as CmsEntryOpenSearchValueSearch.Transform);

        expect(result).toEqual(expected);
    });

    it("should return passed value as it is not time field", () => {
        const result = search.transform({
            field: notTimeField,
            value: "someValue"
        } as CmsEntryOpenSearchValueSearch.Transform);

        expect(result).toEqual("someValue");
    });

    it("should be targeting datetime field", () => {
        expect(search.fieldType).toEqual("datetime");
    });
});
