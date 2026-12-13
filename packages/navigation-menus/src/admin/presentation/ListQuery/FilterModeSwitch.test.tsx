// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AdminUiProvider } from "@webiny/admin-ui";
import type { FilterModeSwitchProps } from "./FilterModeSwitch.js";
import { FilterModeSwitch } from "./FilterModeSwitch.js";

afterEach(() => {
    cleanup();
});

const renderSwitch = (overrides: Partial<FilterModeSwitchProps> = {}): FilterModeSwitchProps => {
    const props: FilterModeSwitchProps = {
        mode: "conditions",
        conditionsDisabled: false,
        readOnly: false,
        onChange: vi.fn(),
        ...overrides
    };
    render(
        <AdminUiProvider>
            <FilterModeSwitch {...props} />
        </AdminUiProvider>
    );
    return props;
};

const option = (name: string): HTMLButtonElement =>
    screen.getByRole("radio", { name }) as HTMLButtonElement;

describe("FilterModeSwitch", () => {
    it("is a radio group named by its visible label", () => {
        const props = renderSwitch();
        expect(screen.getByRole("radiogroup", { name: "Filter mode" })).toBeTruthy();
        expect(option("Conditions").getAttribute("aria-checked")).toBe("true");

        fireEvent.click(option("Raw"));
        expect(props.onChange).toHaveBeenCalledWith("raw");
    });

    it("disables Conditions while the filter is not representable", () => {
        renderSwitch({ mode: "raw", conditionsDisabled: true });
        expect(option("Conditions").disabled).toBe(true);
        expect(option("Raw").disabled).toBe(false);
    });

    it("disables both when read-only", () => {
        renderSwitch({ readOnly: true });
        expect(option("Conditions").disabled).toBe(true);
        expect(option("Raw").disabled).toBe(true);
    });

    it("says a rule can only be edited in Raw while Conditions is off", () => {
        renderSwitch({ mode: "raw", conditionsDisabled: true });
        expect(screen.getByText("This rule can only be edited in Raw.")).toBeTruthy();
    });

    it("has no Raw note while Conditions is available", () => {
        renderSwitch();
        expect(screen.queryByText("This rule can only be edited in Raw.")).toBeNull();
    });
});
