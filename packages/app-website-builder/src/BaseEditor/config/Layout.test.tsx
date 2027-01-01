/**
 * @vitest-environment jsdom
 */
import React from "react";
import { cleanup } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { CompositionProvider } from "@webiny/react-composition";
import { Layout } from "./Layout.js";

const BAR_HEIGHT = 32;

vi.mock("@webiny/app-admin", () => ({ BannerBar: () => <div data-testid={"banner-bar"} /> }));
vi.mock("~/DocumentEditor/index.js", () => ({
    useDocumentEditor: () => ({ updateEditor: () => {} })
}));
vi.mock("./EditorConfig.js", () => {
    const Nothing = () => null;
    const TopBar = () => <div data-testid={"top-bar"} />;
    return {
        EditorConfig: { Ui: { TopBar, Panels: Nothing, Content: Nothing, Elements: Nothing } }
    };
});

describe("Layout", () => {
    beforeEach(() => {
        vi.stubGlobal(
            "ResizeObserver",
            class {
                observe() {}
                disconnect() {}
            }
        );
        vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
            width: 0,
            height: BAR_HEIGHT
        } as DOMRect);
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it("shows the admin's banner bar above the editor, which gives up its height", () => {
        render(
            <CompositionProvider>
                <Layout />
            </CompositionProvider>
        );

        const editor = screen.getByTestId("top-bar").parentElement!;
        const bar = screen.getByTestId("banner-bar");
        expect(editor.contains(bar)).toBe(false);
        expect(bar.compareDocumentPosition(editor)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        expect(editor.style.getPropertyValue("--wb-editor-reserved-height")).toBe(
            `${BAR_HEIGHT}px`
        );
    });
});
