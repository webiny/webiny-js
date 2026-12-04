import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { useStyles } from "./useStyles.js";

interface TestState {
    editor: object;
    breakpointNames: string[];
}

const state = vi.hoisted((): TestState => ({
    editor: {},
    breakpointNames: []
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

interface FakeStore {
    breakpointNames: string[];
}

// `breakpointNames` is private on the real store; the fake above exposes it.
const namesOf = (store: unknown): string[] => {
    const fakeStore = store as FakeStore;
    return fakeStore.breakpointNames;
};

describe("useStyles", () => {
    beforeEach(() => {
        state.editor = {};
    });

    it("creates a new store when breakpoint names change and the count stays the same", () => {
        state.breakpointNames = ["desktop", "tablet", "mobile"];
        const { result, rerender } = renderHook(() => useStyles("element-1"));
        const namesBefore = namesOf(result.current.store);
        expect(namesBefore).toEqual(["desktop", "tablet", "mobile"]);

        state.breakpointNames = ["lg", "md", "sm"];
        rerender();
        const namesAfter = namesOf(result.current.store);
        expect(namesAfter).toEqual(["lg", "md", "sm"]);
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
        const secondNames = namesOf(second.result.current.store);
        expect(secondNames).toEqual(["a", "b;c"]);
    });
});
