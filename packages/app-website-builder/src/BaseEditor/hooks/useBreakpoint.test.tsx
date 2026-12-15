import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { renderHook } from "@testing-library/react";
import type { Breakpoint } from "@webiny/website-builder-sdk";
import { useBreakpoint } from "./useBreakpoint.js";

interface TestState {
    breakpoints: Breakpoint[];
}

const state = vi.hoisted((): TestState => ({
    breakpoints: []
}));

vi.mock("~/DocumentEditor/index.js", () => ({
    useDocumentEditor: () => ({})
}));

vi.mock("~/BaseEditor/hooks/useSelectFromEditor.js", () => ({
    useSelectFromEditor: (selector: (editorState: object) => unknown) => selector({})
}));

vi.mock("~/BaseEditor/components/index.js", () => ({
    useWebsiteBuilderTheme: () => ({
        theme: { breakpoints: state.breakpoints.map(bp => ({ ...bp })) }
    })
}));

const createBreakpoint = (name: string, maxWidth: number): Breakpoint => {
    return { name, title: name, description: "", icon: "", minWidth: 0, maxWidth };
};

describe("useBreakpoint", () => {
    it("keeps the same arrays while the theme sends the same breakpoints", () => {
        state.breakpoints = [createBreakpoint("desktop", 4000), createBreakpoint("mobile", 600)];
        const { result, rerender } = renderHook(() => useBreakpoint());
        const first = result.current;

        rerender();
        expect(result.current.breakpoints).toBe(first.breakpoints);
        expect(result.current.breakpointNames).toBe(first.breakpointNames);
        expect(result.current.breakpoint).toBe(first.breakpoint);
    });

    it("returns the new active breakpoint when only its width changes", () => {
        state.breakpoints = [createBreakpoint("desktop", 4000), createBreakpoint("mobile", 600)];
        const { result, rerender } = renderHook(() => useBreakpoint());
        expect(result.current.breakpoint.maxWidth).toBe(4000);

        state.breakpoints = [createBreakpoint("desktop", 3000), createBreakpoint("mobile", 600)];
        rerender();
        expect(result.current.breakpoint.maxWidth).toBe(3000);
    });
});
