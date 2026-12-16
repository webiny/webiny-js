// @vitest-environment jsdom
/*
 * A disabled select must not offer its reset action. The reset icon renders as a span, so
 * `disabled` did not stop a click on it from clearing the value.
 */
import React from "react";
import { afterEach } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { AdminUiContext } from "~/AdminUiProvider/AdminUiProvider.js";
import type { AdminUiContextValue } from "~/AdminUiProvider/AdminUiProvider.js";
import { Select } from "~/Select/index.js";
import { MultiSelect } from "~/MultiSelect/index.js";

// No SVG transform in the test runner: the icons these controls render become empty components.
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/info.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_up.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/search.svg", () => ({ ReactComponent: () => null }));

const context = {
    compileMarkdown: (markdown: React.ReactNode) => markdown
} as unknown as AdminUiContextValue;

const renderIn = (ui: React.ReactElement) =>
    render(<AdminUiContext.Provider value={context}>{ui}</AdminUiContext.Provider>);

beforeAll(() => {
    // Radix measures its parts; jsdom has no ResizeObserver.
    globalThis.ResizeObserver ??= class {
        observe() {}
        unobserve() {}
        disconnect() {}
    } as unknown as typeof ResizeObserver;
});

afterEach(cleanup);

const options = [
    { label: "Supabase s1", value: "s1" },
    { label: "Default", value: "default" }
];

describe("reset action", () => {
    it("is offered on an enabled select", () => {
        renderIn(<Select options={options} value={"s1"} onChange={vi.fn()} />);

        expect(screen.queryByText("Reset")).not.toBeNull();
    });

    it("is not offered on a disabled select", () => {
        const onChange = vi.fn();
        renderIn(<Select options={options} value={"s1"} onChange={onChange} disabled />);

        const reset = screen.queryByText("Reset");
        if (reset) {
            fireEvent.pointerDown(reset);
        }

        expect(reset).toBeNull();
        expect(onChange).not.toHaveBeenCalled();
    });

    it("is offered on an enabled multi select", () => {
        renderIn(<MultiSelect options={options} value={["s1"]} onChange={vi.fn()} />);

        expect(screen.queryByText("Reset")).not.toBeNull();
    });

    it("is not offered on a disabled multi select", () => {
        renderIn(<MultiSelect options={options} value={["s1"]} onChange={vi.fn()} disabled />);

        expect(screen.queryByText("Reset")).toBeNull();
    });
});
