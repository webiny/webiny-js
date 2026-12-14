// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { act } from "@testing-library/react";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import { createReactiveComponent } from "@webiny/app-admin";
import { AdminUiProvider } from "@webiny/admin-ui";
import type { QueryField } from "~/admin/domain/listQuery/QueryField.js";
import { createQueryFields } from "~/admin/testing/createQueryFields.js";
import { ConditionBuilder } from "./ConditionBuilder.js";
import { ListQueryState } from "./ListQueryState.js";

// No SVG transform in the test runner.
vi.mock("@webiny/icons/add.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/calendar_month.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check_circle.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/chevron_left.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/chevron_right.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/info.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_up.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/schedule.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/search.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/warning_amber.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/delete.svg", () => ({ ReactComponent: () => null }));

interface HarnessProps {
    state: ListQueryState;
    fields: QueryField[];
    readOnly?: boolean;
    note?: string;
    errors?: Record<string, string>;
}

const Harness = createReactiveComponent((props: HarnessProps) => (
    <AdminUiProvider>
        <ConditionBuilder
            fields={props.fields}
            rows={props.state.rows}
            unfinished={props.state.unfinished}
            errors={props.state.errorsFor(props.errors ?? {})}
            readOnly={props.readOnly ?? false}
            note={props.note}
            onAdd={() => props.state.addRow()}
            onRemove={key => props.state.removeRow(key)}
            onField={(key, fieldId) => props.state.setField(key, fieldId)}
            onOperator={(key, operator) => props.state.setOperator(key, operator)}
            onValue={(key, input) => props.state.setValue(key, input)}
        />
    </AdminUiProvider>
));

interface RenderOptions {
    where?: unknown;
    readOnly?: boolean;
    note?: string;
    errors?: Record<string, string>;
}

const renderBuilder = (options: RenderOptions = {}): ListQueryState => {
    const fields = createQueryFields();
    const state = new ListQueryState({ extractFolder: false, matchFixed: null });
    state.setFields(fields);
    state.sync(options.where);
    render(
        <Harness
            state={state}
            fields={fields}
            readOnly={options.readOnly}
            note={options.note}
            errors={options.errors}
        />
    );
    return state;
};

beforeAll(() => {
    globalThis.ResizeObserver ??= class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    };
    Element.prototype.scrollIntoView ??= () => undefined;
    Element.prototype.hasPointerCapture ??= () => false;
    Element.prototype.releasePointerCapture ??= () => undefined;
});

afterEach(() => {
    cleanup();
});

const row = (index: number) => within(screen.getByRole("group", { name: `Condition ${index}` }));

const openSelect = async (index: number, name: string): Promise<string[]> => {
    act(() => {
        fireEvent.keyDown(row(index).getByRole("combobox", { name }), { key: "Enter" });
    });
    const options = await screen.findAllByRole("option");
    return options.map(option => option.textContent ?? "");
};

const pick = async (index: number, name: string, label: string): Promise<void> => {
    act(() => {
        fireEvent.keyDown(row(index).getByRole("combobox", { name }), { key: "Enter" });
    });
    const option = await screen.findByRole("option", { name: label });
    act(() => {
        fireEvent.keyDown(option, { key: "Enter" });
    });
};

describe("ConditionBuilder", () => {
    it("adds a row with the first field and operator", () => {
        const state = renderBuilder();
        fireEvent.click(screen.getByRole("button", { name: "Add condition" }));

        expect(state.rows).toHaveLength(1);
        expect(row(1).getByRole("combobox", { name: "Field" }).textContent).toContain("Title");
        expect(row(1).getByRole("combobox", { name: "Operator" }).textContent).toContain("is");
        expect(row(1).getByRole("textbox", { name: "Value" })).toBeTruthy();
    });

    it("changing the field resets operator and value", async () => {
        const state = renderBuilder({ where: { title_contains: "A" } });
        await pick(1, "Field", "Price");

        expect(state.rows[0]).toMatchObject({ fieldId: "price", operator: "eq", filled: false });
        expect(row(1).getByRole<HTMLInputElement>("spinbutton", { name: "Value" }).value).toBe("");
    });

    it("removes a row", () => {
        const state = renderBuilder({ where: { AND: [{ title: "A" }, { price: 1 }] } });
        fireEvent.click(row(1).getByRole("button", { name: "Remove condition" }));

        expect(state.written().where).toEqual({ price: 1 });
    });

    it("types a text and a number value", () => {
        const state = renderBuilder({ where: { AND: [{ title: "A" }, { price: 1 }] } });
        fireEvent.change(row(1).getByRole("textbox", { name: "Value" }), {
            target: { value: "B" }
        });
        fireEvent.change(row(2).getByRole("spinbutton", { name: "Value" }), {
            target: { value: "7" }
        });

        expect(state.written().where).toEqual({ AND: [{ title: "B" }, { price: 7 }] });
    });

    it("offers Yes / No for a boolean", async () => {
        const state = renderBuilder({ where: { active: true } });
        expect(await openSelect(1, "Value")).toEqual(["Yes", "No"]);
        act(() => {
            fireEvent.keyDown(screen.getByRole("option", { name: "No" }), { key: "Enter" });
        });
        expect(state.written().where).toEqual({ active: false });
    });

    it("offers a choice field's options with its note", async () => {
        renderBuilder({ where: { folderId: "f1" } });
        expect(
            row(1).getByText("This folder only. Entries in its subfolders are not included.")
        ).toBeTruthy();
        expect(await openSelect(1, "Value")).toEqual(["Products"]);
    });

    it("shows a kept choice value as not available", async () => {
        renderBuilder({ where: { folderId: "root" } });
        expect(await openSelect(1, "Value")).toEqual(["Products", "root (not available)"]);
    });

    it("shows two numbers for between and keeps a half-typed pair", () => {
        const state = renderBuilder({ where: { price_between: [1, 9] } });
        const from = row(1).getByRole<HTMLInputElement>("spinbutton", { name: "From" });
        const to = row(1).getByRole<HTMLInputElement>("spinbutton", { name: "To" });
        expect([from.value, to.value]).toEqual(["1", "9"]);

        fireEvent.change(to, { target: { value: "" } });
        expect(state.rows[0].filled).toBe(false);
        expect(row(1).getByRole<HTMLInputElement>("spinbutton", { name: "From" }).value).toBe("1");
    });

    it("shows a list input for in", () => {
        renderBuilder({ where: { AND: [{ category_in: ["energy"] }, { title_in: ["a"] }] } });
        expect(row(1).getByText("Energy")).toBeTruthy();
        expect(row(2).getByText("a")).toBeTruthy();
    });

    it("shows a date picker for date operators", () => {
        renderBuilder({
            where: {
                AND: [
                    { publishedOn_lte: "2026-12-07" },
                    { publishedOn: "2026-12-07T10:00:00.000Z" }
                ]
            }
        });
        // A date range operator picks a day; "is exactly" picks a date and time.
        expect(row(1).getByRole("button", { name: "Value" }).textContent).toContain(
            "December 7th, 2026"
        );
        expect(row(1).getByRole("button", { name: "Value" }).textContent).not.toMatch(/AM|PM/);
        expect(row(2).getByRole("button", { name: "Value" }).textContent).toMatch(
            /December 7th, 2026 \d+:\d+ (AM|PM)/
        );
    });

    it("keeps a stored date that does not parse and shows it as not available", () => {
        const state = renderBuilder({
            where: { AND: [{ publishedOn_gt: "soon" }, { publishedOn: "later" }] }
        });
        expect(row(1).getByText("soon (not available)")).toBeTruthy();
        expect(row(2).getByText("later (not available)")).toBeTruthy();
        expect(row(1).getByRole("button", { name: "Value" }).textContent).not.toContain("soon");
        expect(state.written().where).toEqual({
            AND: [{ publishedOn_gt: "soon" }, { publishedOn: "later" }]
        });
    });

    it("shows no value input for is empty", () => {
        renderBuilder({ where: { title: null } });
        expect(row(1).getByRole("combobox", { name: "Operator" }).textContent).toContain(
            "is empty"
        );
        expect(row(1).queryByRole("textbox", { name: "Value" })).toBeNull();
    });

    it("offers is empty / is not empty only for a field with emptyOperators", async () => {
        renderBuilder({ where: { AND: [{ title: "A" }, { path: "/a" }] } });
        expect(await openSelect(1, "Operator")).toEqual([
            "is",
            "is not",
            "is any of",
            "is none of",
            "contains",
            "starts with",
            "is empty",
            "is not empty"
        ]);
        act(() => {
            fireEvent.keyDown(screen.getAllByRole("option")[0], { key: "Escape" });
        });
        cleanup();
        renderBuilder({ where: { path: "/a" } });
        expect(await openSelect(1, "Operator")).toEqual(["is", "starts with"]);
    });

    it("lists only fields with operators and adds a removed field as not available", async () => {
        renderBuilder({ where: { region: "eu" } });
        const options = await openSelect(1, "Field");
        expect(options).not.toContain("Created");
        expect(options).toContain("region (not available)");
    });

    it("shows row errors, the block error and the note", () => {
        const state = renderBuilder({
            where: { AND: [{ title: "A" }, { price: 1 }] },
            errors: { "where.AND.1.price": "Too big.", "where.OR": "Bad." },
            note: "Only fields the API can filter by are listed."
        });
        expect(state.rows).toHaveLength(2);
        expect(row(2).getByText("Too big.")).toBeTruthy();
        expect(screen.getByText("Bad.")).toBeTruthy();
        expect(screen.getByText("Only fields the API can filter by are listed.")).toBeTruthy();
    });

    it("shows the empty value error on a revealed row and marks its value", async () => {
        const state = renderBuilder({ where: { title: "A" } });
        await pick(1, "Field", "Price");
        act(() => state.revealEmpty());

        expect(row(1).getByText("Enter a value.")).toBeTruthy();
        const value = row(1).getByRole("spinbutton", { name: "Value" });
        expect(value.closest("[data-row-error]")).not.toBeNull();
    });

    it("does not mark the value of a filled row", () => {
        renderBuilder({ where: { title: "A" } });

        const value = row(1).getByRole("textbox", { name: "Value" });
        expect(value.closest("[data-row-error]")).toBeNull();
    });

    it("disables add at 50 rows", () => {
        const state = renderBuilder();
        act(() => {
            for (let index = 0; index < 50; index++) {
                state.addRow();
            }
        });
        expect(
            screen.getByRole<HTMLButtonElement>("button", { name: "Add condition" }).disabled
        ).toBe(true);
        expect(screen.getByText("A rule can have up to 50 conditions.")).toBeTruthy();
    });

    it("disables add when read-only at 50 rows, without the cap tooltip", () => {
        const conditions = Array.from({ length: 50 }, () => ({ title: "A" }));
        renderBuilder({ where: { AND: conditions }, readOnly: true });
        expect(
            screen.getByRole<HTMLButtonElement>("button", { name: "Add condition" }).disabled
        ).toBe(true);
        expect(screen.queryByText("A rule can have up to 50 conditions.")).toBeNull();
    });

    it("disables everything when read-only", () => {
        renderBuilder({
            where: { AND: [{ title: "A" }, { price_between: [1, 2] }] },
            readOnly: true
        });
        expect(screen.queryByText("A rule can have up to 50 conditions.")).toBeNull();
        expect(
            screen.getByRole<HTMLButtonElement>("button", { name: "Add condition" }).disabled
        ).toBe(true);
        for (const index of [1, 2]) {
            for (const control of row(index).getAllByRole("combobox")) {
                expect(
                    control.hasAttribute("disabled") ||
                        control.getAttribute("aria-disabled") === "true"
                ).toBe(true);
            }
            expect(
                row(index).getByRole<HTMLButtonElement>("button", { name: "Remove condition" })
                    .disabled
            ).toBe(true);
        }
        expect(row(1).getByRole<HTMLInputElement>("textbox", { name: "Value" }).disabled).toBe(
            true
        );
        expect(row(2).getByRole<HTMLInputElement>("spinbutton", { name: "From" }).disabled).toBe(
            true
        );
    });
});
