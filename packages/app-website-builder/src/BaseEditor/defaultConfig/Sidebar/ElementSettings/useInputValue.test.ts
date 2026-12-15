import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { act } from "@testing-library/react";
import { ComponentManifestToAstConverter } from "@webiny/website-builder-sdk";
import { createTextInput } from "@webiny/website-builder-sdk";
import type { Document } from "@webiny/website-builder-sdk";
import type { DocumentElementBindings } from "@webiny/website-builder-sdk";
import { useInputValue } from "./useInputValue.js";

const ELEMENT_ID = "heading";
const BREAKPOINTS = [{ name: "desktop" }, { name: "tablet" }, { name: "mobile" }];
const BREAKPOINT_NAMES = BREAKPOINTS.map(bp => bp.name);

const textInput = createTextInput({ name: "text" });
const inputsAst = ComponentManifestToAstConverter.convert([textInput]);

const state = vi.hoisted(() => ({
    document: undefined as unknown as Document,
    breakpoint: "mobile"
}));

const editor = {
    updateDocument: (cb: (document: Document) => void) => cb(state.document),
    executeCommand: vi.fn()
};

vi.mock("~/DocumentEditor/index.js", () => ({
    useDocumentEditor: () => editor
}));

vi.mock("~/BaseEditor/index.js", () => ({
    Commands: {}
}));

vi.mock("~/BaseEditor/hooks/useBreakpoint.js", () => ({
    useBreakpoint: () => ({
        breakpoint: { name: state.breakpoint },
        breakpoints: BREAKPOINTS,
        breakpointNames: BREAKPOINT_NAMES
    })
}));

vi.mock("~/BaseEditor/hooks/useElementInputsAst.js", () => ({
    useElementInputsAst: () => inputsAst
}));

vi.mock("./useElementFactory.js", () => ({
    useElementFactory: () => ({})
}));

// The real `useBindingsForElement` runs on top of this, and resolves the bindings for the breakpoint.
vi.mock("~/BaseEditor/hooks/useSelectFromDocument.js", () => ({
    useSelectFromDocument: (selector: (document: Document) => unknown) => selector(state.document)
}));

vi.mock("~/editorSdk/utils/executeOnChange.js", () => ({
    executeOnChange: () => [],
    applyAncestorUpdates: () => {}
}));

// A heading shown on desktop and tablet, hidden on mobile.
const headingHiddenOnMobile = (): DocumentElementBindings => ({
    inputs: {
        text: { id: "text", type: "text", static: "Hello" }
    },
    styles: {
        display: { static: "block" }
    },
    overrides: {
        mobile: {
            styles: {
                display: { static: "none" }
            }
        }
    }
});

const changeText = async (text: string) => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useInputValue(ELEMENT_ID, inputsAst[0]));

    act(() => {
        result.current.onChange(({ value }) => value.set(text));
    });

    // `onChange` runs in a `setTimeout`.
    await act(async () => {
        vi.runAllTimers();
    });
    vi.useRealTimers();
};

describe("useInputValue", () => {
    beforeEach(() => {
        state.document = {
            bindings: { [ELEMENT_ID]: headingHiddenOnMobile() }
        } as unknown as Document;
    });

    it("keeps the style overrides of the current breakpoint when an input changes", async () => {
        state.breakpoint = "mobile";

        await changeText("Hello world");

        // The text input is not responsive, so the new text goes to the base inputs.
        const bindings = state.document.bindings[ELEMENT_ID];
        expect(bindings.inputs?.text?.static).toBe("Hello world");
        expect(bindings.overrides?.mobile?.styles).toEqual({ display: { static: "none" } });
        expect(bindings.styles).toEqual({ display: { static: "block" } });
    });

    it("keeps the base styles and the overrides when an input changes on the base breakpoint", async () => {
        state.breakpoint = "desktop";

        await changeText("Hello world");

        const bindings = state.document.bindings[ELEMENT_ID];
        expect(bindings.inputs?.text?.static).toBe("Hello world");
        expect(bindings.styles).toEqual({ display: { static: "block" } });
        expect(bindings.overrides?.mobile?.styles).toEqual({ display: { static: "none" } });
    });
});
