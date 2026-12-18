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
import { Select as SelectPrimitives } from "radix-ui";
import { SelectItem } from "./SelectItem.js";

/* No SVG transform in the test runner: the icons these controls render become empty components. */
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));

beforeAll(() => {
    /* Radix measures its parts; jsdom has no ResizeObserver or pointer capture. */
    globalThis.ResizeObserver ??= class {
        observe() {}
        unobserve() {}
        disconnect() {}
    } as unknown as typeof ResizeObserver;
    Element.prototype.scrollIntoView ??= () => {};
    Element.prototype.hasPointerCapture ??= () => false;
});

afterEach(cleanup);

const renderItem = (item: React.ReactElement) =>
    render(
        <SelectPrimitives.Root open value={"a"}>
            <SelectPrimitives.Trigger />
            <SelectPrimitives.Portal>
                <SelectPrimitives.Content>
                    <SelectPrimitives.Viewport>{item}</SelectPrimitives.Viewport>
                </SelectPrimitives.Content>
            </SelectPrimitives.Portal>
        </SelectPrimitives.Root>
    );

describe("SelectItem", () => {
    it("without an icon, renders the label as the direct text child, as before", () => {
        renderItem(<SelectItem value={"a"}>Alpha</SelectItem>);

        const option = screen.getByRole("option");
        expect(option.children).toHaveLength(2);
        expect(option.children[0].tagName).toBe("SPAN");
        expect(option.children[0].textContent).toBe("Alpha");
        expect(option.children[0].className).toBe("");
        expect(option.querySelector(".flex.items-center.gap-sm-extra")).toBeNull();
    });

    it("with an icon, renders it once, before the label", () => {
        renderItem(
            <SelectItem value={"a"} icon={<i data-testid={"swatch"} />}>
                Alpha
            </SelectItem>
        );

        const option = screen.getByRole("option");
        const swatches = screen.getAllByTestId("swatch");
        expect(swatches).toHaveLength(1);
        expect(swatches[0].nextElementSibling?.textContent).toBe("Alpha");
        expect(option.textContent).toContain("Alpha");
    });
});
