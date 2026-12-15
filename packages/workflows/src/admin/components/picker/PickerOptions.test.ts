// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createPickerOption } from "~/admin/editor/testing/createPickerOption.js";
import type { PickerOption } from "./PickerOption.js";
import { PickerOptions } from "./PickerOptions.js";
import { PICKER_ANY_VALUE } from "./pickerTexts.js";

const createOptions = (count: number): PickerOption[] => {
    return Array.from({ length: count }, (_, index) => {
        return createPickerOption({ id: `id-${index}`, label: `Item ${index}` });
    });
};

describe("PickerOptions.limit", () => {
    it("returns an empty list as it is", () => {
        expect(PickerOptions.limit([])).toEqual({ options: [], hasMore: false });
    });

    it("returns 50 options or fewer as they are", () => {
        const options = createOptions(50);

        const limited = PickerOptions.limit(options);

        expect(limited.options).toHaveLength(50);
        expect(limited.hasMore).toBe(false);
    });

    it("cuts more than 50 options to the first 50 and says there are more", () => {
        const options = createOptions(51);

        const limited = PickerOptions.limit(options);

        expect(limited.options).toHaveLength(50);
        expect(limited.options[0].id).toBe("id-0");
        expect(limited.options[49].id).toBe("id-49");
        expect(limited.hasMore).toBe(true);
    });
});

const legal = createPickerOption({ id: "t1", label: "Legal" });
const press = createPickerOption({ id: "t2", label: "Press" });
const sales = createPickerOption({ id: "t3", label: "Sales" });

describe("PickerOptions.commandOptions", () => {
    it("lists the search results with their option as the item", () => {
        const commandOptions = PickerOptions.commandOptions([], [legal, press], false, "");

        expect(commandOptions).toEqual([
            { label: "Legal", value: "t1", disabled: false, item: legal },
            { label: "Press", value: "t2", disabled: false, item: press }
        ]);
    });

    it("puts a chosen item the search does not contain first", () => {
        const commandOptions = PickerOptions.commandOptions([sales], [legal, press], false, "");

        expect(commandOptions.map(option => option.value)).toEqual(["t3", "t1", "t2"]);
    });

    it("does not repeat a chosen item the search contains", () => {
        const commandOptions = PickerOptions.commandOptions([press], [legal, press], false, "");

        expect(commandOptions.map(option => option.value)).toEqual(["t1", "t2"]);
    });

    it("lists an unknown item as disabled so it cannot be picked again", () => {
        const unknown = createPickerOption({
            id: "t9",
            label: "Unknown item",
            warning: "This item no longer exists."
        });

        const commandOptions = PickerOptions.commandOptions([unknown], [legal], false, "");

        expect(commandOptions[0].disabled).toBe(true);
        expect(commandOptions[1].disabled).toBe(false);
    });

    it("adds a disabled hint line when the search was cut", () => {
        const commandOptions = PickerOptions.commandOptions([], [legal], true, "le");

        expect(commandOptions).toHaveLength(2);
        expect(commandOptions[1].label).toBe("More matches. Keep typing to narrow the list.");
        expect(commandOptions[1].disabled).toBe(true);
        expect(commandOptions[1].item).toBeUndefined();
    });

    it("ends the hint's value with the query so the list's own filter keeps it", () => {
        const commandOptions = PickerOptions.commandOptions([], [legal], true, "le");

        expect(commandOptions[1].value.endsWith("le")).toBe(true);
    });

    it("adds no hint line when the search was not cut", () => {
        const commandOptions = PickerOptions.commandOptions([], [legal], false, "le");

        expect(commandOptions).toHaveLength(1);
    });

    it("puts the clear row first when anyLabel is given, with the any value and no icon", () => {
        const commandOptions = PickerOptions.commandOptions([], [legal], false, "", "Any folder");

        expect(commandOptions[0]).toEqual({
            label: "Any folder",
            value: PICKER_ANY_VALUE,
            disabled: false,
            item: createPickerOption({ id: PICKER_ANY_VALUE, label: "Any folder" })
        });
        expect(commandOptions.map(option => option.value)).toEqual([PICKER_ANY_VALUE, "t1"]);
    });

    it("keeps the clear row ahead of a chosen item the search does not contain", () => {
        const commandOptions = PickerOptions.commandOptions(
            [sales],
            [legal],
            false,
            "",
            "Any folder"
        );

        expect(commandOptions.map(option => option.value)).toEqual([PICKER_ANY_VALUE, "t3", "t1"]);
    });

    it("does not count the clear row toward the hint line", () => {
        const commandOptions = PickerOptions.commandOptions([], [legal], true, "le", "Any folder");

        expect(commandOptions.map(option => option.label)).toEqual([
            "Any folder",
            "Legal",
            "More matches. Keep typing to narrow the list."
        ]);
    });

    it("has no clear row without anyLabel or with a null one", () => {
        const without = PickerOptions.commandOptions([], [legal], false, "");
        const withNull = PickerOptions.commandOptions([], [legal], false, "", null);

        expect(without.map(option => option.value)).toEqual(["t1"]);
        expect(withNull.map(option => option.value)).toEqual(["t1"]);
    });

    it("lists a disabled option as disabled and keeps muted and icon on the item", () => {
        const locked = createPickerOption({
            id: "f9",
            label: "Restricted folder",
            muted: true,
            disabled: true,
            icon: "lock"
        });

        const commandOptions = PickerOptions.commandOptions([locked], [legal], false, "");

        expect(commandOptions[0].disabled).toBe(true);
        expect(commandOptions[0].item).toEqual(locked);
        expect(commandOptions[1].disabled).toBe(false);
    });
});

describe("PickerOptions.emptyMessage", () => {
    it("names the search text", () => {
        expect(PickerOptions.emptyMessage("leg")).toBe("Nothing matches “leg”.");
    });

    it("gives the library's own text when nothing was typed", () => {
        expect(PickerOptions.emptyMessage("")).toBe("No results.");
    });
});

describe("PickerOptions.resolveSelection", () => {
    const legal = createPickerOption({ id: "t1", label: "Legal" });
    const press = createPickerOption({
        id: "t2",
        label: "Press",
        description: "3 members",
        warning: "This team has no members"
    });

    it("returns nothing for no ids", () => {
        expect(PickerOptions.resolveSelection([], [legal], [press])).toEqual([]);
    });

    it("prefers the selected item over the search result with the same id", () => {
        const renamed: PickerOption = { ...legal, label: "Legal team" };

        const chosen = PickerOptions.resolveSelection(["t1"], [legal], [renamed]);

        expect(chosen).toEqual([legal]);
    });

    it("falls back to the search result", () => {
        expect(PickerOptions.resolveSelection(["t2"], [legal], [press])).toEqual([press]);
    });

    it("returns an unknown item for an id nobody knows", () => {
        expect(PickerOptions.resolveSelection(["t9"], [legal], [press])).toEqual([
            createPickerOption({
                id: "t9",
                label: "Unknown item",
                warning: "This item no longer exists."
            })
        ]);
    });

    it("keeps the order of the ids", () => {
        const chosen = PickerOptions.resolveSelection(["t2", "t9", "t1"], [legal], [press]);

        expect(chosen.map(option => option.id)).toEqual(["t2", "t9", "t1"]);
    });
});
