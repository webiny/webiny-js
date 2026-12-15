import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { useStyles } from "./useStyles.js";

const state = vi.hoisted(() => ({
    editor: undefined as unknown as object,
    breakpoints: [{ name: "desktop" }, { name: "tablet" }, { name: "mobile" }]
}));

vi.mock("~/DocumentEditor/index.js", () => ({
    useDocumentEditor: () => state.editor
}));

vi.mock("~/BaseEditor/hooks/useBreakpoint.js", () => ({
    useBreakpoint: () => ({
        breakpoint: state.breakpoints[0],
        breakpoints: state.breakpoints,
        breakpointNames: state.breakpoints.map(bp => bp.name)
    })
}));

// The real store reads the document from the editor. These tests only check which store `useStyles` returns.
vi.mock("./StylesStore.js", () => ({
    StylesStore: class {
        public editor: object;
        public elementId: string;
        public breakpointNames: string[];
        public vm = { styles: {}, metadata: {}, inheritanceMap: {} };

        constructor(editor: object, elementId: string, breakpointNames: string[]) {
            this.editor = editor;
            this.elementId = elementId;
            this.breakpointNames = breakpointNames;
        }
    }
}));

const renderStore = (editor: object, elementId: string) => {
    state.editor = editor;
    const { result } = renderHook(() => useStyles(elementId));
    return result.current.store as unknown as { editor: object; elementId: string };
};

describe("useStyles", () => {
    it("returns the same store for the same element in the same editor", () => {
        const editor = {};

        const firstStore = renderStore(editor, "el-1");
        const secondStore = renderStore(editor, "el-1");

        expect(secondStore).toBe(firstStore);
    });

    it("returns a separate store per editor for the same element ID", () => {
        // A duplicated or translated page keeps the element IDs of the original page.
        const originalPageEditor = {};
        const duplicatedPageEditor = {};

        const originalStore = renderStore(originalPageEditor, "el-1");
        const duplicatedStore = renderStore(duplicatedPageEditor, "el-1");

        expect(duplicatedStore).not.toBe(originalStore);
        expect(originalStore.editor).toBe(originalPageEditor);
        expect(duplicatedStore.editor).toBe(duplicatedPageEditor);
    });
});
