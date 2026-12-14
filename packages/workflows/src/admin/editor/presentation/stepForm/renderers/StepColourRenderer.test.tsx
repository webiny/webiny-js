// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { beforeAll } from "vitest";
import { vi } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import { renderStepFormField } from "~/admin/editor/testing/renderStepFormField.js";
import { createTestFormModelFactory } from "~/admin/editor/testing/createTestFormModelFactory.js";
import { buildCommonFields } from "../buildCommonFields.js";
import { StepColourRenderer } from "./StepColourRenderer.js";

const createColourForm = (colour: string, readOnly = false) => {
    const form = createTestFormModelFactory().create({
        fields: registry => {
            const common = buildCommonFields({ registry, descriptionPlaceholder: "", readOnly });
            return { color: common.color };
        }
    });
    form.setData({ color: colour }, { dirty: false });
    return form;
};

const renderColour = (colour: string, readOnly = false) => {
    const form = createColourForm(colour, readOnly);
    renderStepFormField({ form, name: "color", Renderer: StepColourRenderer });
    return form;
};

/* No SVG transform in the test runner: the icons the select renders become empty components. */
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_up.svg", () => ({ ReactComponent: () => null }));

const LABELS = [
    "Orange",
    "Rust",
    "Amber",
    "Olive",
    "Teal",
    "Green",
    "Red",
    "Maroon",
    "Gray",
    "Ink"
];

const hexInput = (): HTMLInputElement => {
    return screen.getByLabelText("Hex colour") as HTMLInputElement;
};

const trigger = (): HTMLElement => screen.getByRole("combobox");

const openSelect = () => {
    fireEvent.keyDown(trigger(), { key: "Enter" });
};

const pickOption = (name: string) => {
    openSelect();
    fireEvent.click(screen.getByRole("option", { name }));
};

describe("StepColourRenderer (R273)", () => {
    beforeAll(() => {
        globalThis.ResizeObserver ??= class {
            observe() {}
            unobserve() {}
            disconnect() {}
        } as unknown as typeof ResizeObserver;
        Element.prototype.scrollIntoView ??= () => {};
        Element.prototype.hasPointerCapture ??= () => false;
        Element.prototype.releasePointerCapture ??= () => {};
    });

    afterEach(() => {
        cleanup();
    });

    it("lists the ten presets in order, then Custom", () => {
        renderColour("var(--color-primary-500)");

        openSelect();

        const names = screen.getAllByRole("option").map(option => option.textContent);
        expect(names).toEqual([...LABELS, "Custom"]);
    });

    it("shows the stored preset as selected and hides the custom controls", () => {
        renderColour("var(--color-warning-600)");

        expect(within(trigger()).getByText("Amber")).toBeDefined();
        expect(screen.queryByLabelText("Hex colour")).toBeNull();
        expect(screen.queryByText("Custom colour")).toBeNull();
    });

    it("stores the preset's token string when a preset is picked", () => {
        const form = renderColour("var(--color-primary-500)");

        pickOption("Amber");

        expect(form.field("color").getValue()).toBe("var(--color-warning-600)");
        expect(screen.queryByLabelText("Hex colour")).toBeNull();
    });

    it("reveals the picker and the empty hex box when Custom is picked", () => {
        const form = renderColour("var(--color-primary-500)");

        pickOption("Custom");

        expect(screen.getByText("Custom colour")).toBeDefined();
        expect(hexInput().value).toBe("");
        expect(form.field("color").getValue()).toBe("");
    });

    it("shows the custom controls for a stored hex", () => {
        renderColour("#3B6FD4");

        expect(within(trigger()).getByText("Custom")).toBeDefined();
        expect(hexInput().value).toBe("#3B6FD4");
        expect(screen.getByText("Custom colour")).toBeDefined();
    });

    it("types a custom hex, prepending # when it is missing", () => {
        const form = renderColour("#3B6FD4");

        fireEvent.change(hexInput(), { target: { value: "3B6FD5" } });

        expect(form.field("color").getValue()).toBe("#3B6FD5");
        expect(hexInput().value).toBe("#3B6FD5");
    });

    it("keeps an unfinished hex in the field and shows the error", async () => {
        const form = renderColour("#3B6FD4");

        fireEvent.change(hexInput(), { target: { value: "#3B6" } });

        expect(form.field("color").getValue()).toBe("#3B6");
        expect(hexInput().value).toBe("#3B6");
        expect(await screen.findByText("Enter a hex colour, e.g. #3B6FD4.")).toBeDefined();
    });

    it("goes back to a preset from a custom hex and hides the custom controls", () => {
        const form = renderColour("#3B6FD4");

        pickOption("Teal");

        expect(form.field("color").getValue()).toBe("var(--color-success-500)");
        expect(screen.queryByLabelText("Hex colour")).toBeNull();
    });

    it("shows a loaded colour that is neither as no selection", () => {
        renderColour("blue");

        expect(screen.queryByLabelText("Hex colour")).toBeNull();
        LABELS.forEach(label => {
            expect(within(trigger()).queryByText(label)).toBeNull();
        });
        expect(within(trigger()).queryByText("Custom")).toBeNull();
    });

    it("disables the select and the inputs when read-only", () => {
        renderColour("#3B6FD4", true);

        expect(trigger().hasAttribute("disabled")).toBe(true);
        expect(hexInput().disabled).toBe(true);
    });
});
