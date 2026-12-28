// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { AdminUiProvider } from "@webiny/admin-ui";
import type { ListLimitFieldProps } from "./ListLimitField.js";
import { ListLimitField } from "./ListLimitField.js";

afterEach(() => {
    cleanup();
});

const renderField = (overrides: Partial<ListLimitFieldProps> = {}): ListLimitFieldProps => {
    const props: ListLimitFieldProps = {
        value: "10",
        maxLimit: 100,
        error: null,
        readOnly: false,
        onChange: vi.fn(),
        ...overrides
    };
    render(
        <AdminUiProvider>
            <ListLimitField {...props} />
        </AdminUiProvider>
    );
    return props;
};

const input = (): HTMLInputElement =>
    screen.getByRole<HTMLInputElement>("spinbutton", { name: "Limit" });

describe("ListLimitField", () => {
    it("shows the value and the maximum note and reports the typed text", () => {
        const props = renderField();
        expect(input().value).toBe("10");
        expect(screen.getByText("Default 10, up to 100")).toBeTruthy();

        fireEvent.change(input(), { target: { value: "25" } });
        expect(props.onChange).toHaveBeenCalledWith("25");
    });

    it("shows the error and is disabled when read-only", () => {
        renderField({ error: "Use 100 or less.", readOnly: true });
        expect(screen.getByText("Use 100 or less.")).toBeTruthy();
        expect(input().disabled).toBe(true);
    });
});
