import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { useStyles } from "./useStyles.js";

const state = vi.hoisted(() => ({
    editor: {},
    breakpointNames: [] as string[]
}));

vi.mock("~/DocumentEditor/index.js", () => ({
    useDocumentEditor: () => state.editor
}));

vi.mock("~/BaseEditor/hooks/useSelectFromEditor.js", () => ({
    useSelectFromEditor: (selector: (editorState: object) => unknown) => selector({})
}));

vi.mock("~/BaseEditor/components/index.js", () => ({
    useWebsiteBuilderTheme: () => ({
        theme: { breakpoints: state.breakpointNames.map(name => ({ name })) }
    })
}));

vi.mock("./StylesStore.js", () => ({
    StylesStore: class {
        vm = { styles: {}, metadata: {}, inheritanceMap: {} };
        onChange = () => {};
        onPreviewChange = () => {};

        constructor(
            public editor: object,
            public elementId: string,
            public breakpointNames: string[]
        ) {}
    }
}));

// `breakpointNames` is private on the real store; the fake above exposes it.
const namesOf = (store: unknown) => (store as { breakpointNames: string[] }).breakpointNames;

describe("useStyles", () => {
    beforeEach(() => {
        state.editor = {};
    });

    it("creates a new store when breakpoint names change and the count stays the same", () => {
        state.breakpointNames = ["desktop", "tablet", "mobile"];
        const { result, rerender } = renderHook(() => useStyles("element-1"));
        expect(namesOf(result.current.store)).toEqual(["desktop", "tablet", "mobile"]);

        state.breakpointNames = ["lg", "md", "sm"];
        rerender();
        expect(namesOf(result.current.store)).toEqual(["lg", "md", "sm"]);
    });

    it("keeps the same store while breakpoint names stay the same", () => {
        state.breakpointNames = ["desktop", "tablet", "mobile"];
        const { result, rerender } = renderHook(() => useStyles("element-1"));
        const firstStore = result.current.store;

        // A new theme object with the same names must not create a new store.
        state.breakpointNames = ["desktop", "tablet", "mobile"];
        rerender();
        expect(result.current.store).toBe(firstStore);
    });

    it("does not share a store between breakpoint lists that join to the same string", () => {
        state.breakpointNames = ["a;b", "c"];
        const first = renderHook(() => useStyles("element-1"));

        state.breakpointNames = ["a", "b;c"];
        const second = renderHook(() => useStyles("element-1"));

        expect(second.result.current.store).not.toBe(first.result.current.store);
        expect(namesOf(second.result.current.store)).toEqual(["a", "b;c"]);
    });
});
