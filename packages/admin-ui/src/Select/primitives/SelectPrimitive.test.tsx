// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { SelectPrimitive } from "./SelectPrimitive.js";

/* No SVG transform in the test runner: the icons these controls render become empty components. */
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_up.svg", () => ({ ReactComponent: () => null }));

beforeAll(() => {
    globalThis.ResizeObserver ??= class {
        observe() {}
        unobserve() {}
        disconnect() {}
    } as unknown as typeof ResizeObserver;
});

afterEach(cleanup);

const options = [
    { value: "red", label: "Red", icon: <i data-testid={"option-icon"} /> },
    { value: "blue", label: "Blue" }
];

describe("SelectPrimitive trigger icon", () => {
    it("shows the selected option icon once when there is no startIcon", () => {
        render(<SelectPrimitive options={options} value={"red"} />);

        const trigger = screen.getByRole("combobox");
        expect(trigger.querySelectorAll("[data-testid=option-icon]")).toHaveLength(1);
    });

    it("lets startIcon win over the selected option icon", () => {
        render(
            <SelectPrimitive
                options={options}
                value={"red"}
                startIcon={<i data-testid={"start-icon"} />}
            />
        );

        const trigger = screen.getByRole("combobox");
        expect(trigger.querySelectorAll("[data-testid=start-icon]")).toHaveLength(1);
        expect(trigger.querySelector("[data-testid=option-icon]")).toBeNull();
    });

    it("shows no icon when the selected option has none", () => {
        render(<SelectPrimitive options={options} value={"blue"} />);

        expect(screen.getByRole("combobox").querySelector("[data-testid=option-icon]")).toBeNull();
    });
});
