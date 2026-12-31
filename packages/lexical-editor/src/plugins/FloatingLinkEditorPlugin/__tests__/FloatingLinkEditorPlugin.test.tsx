// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createPortal } from "react-dom";
import type { LexicalEditor, TextNode } from "lexical";
import {
    $createParagraphNode,
    $createTextNode,
    $getRoot,
    COMMAND_PRIORITY_LOW,
    SELECTION_CHANGE_COMMAND
} from "lexical";
import { EditorRefPlugin } from "@lexical/react/LexicalEditorRefPlugin";
import { CompositionProvider } from "@webiny/react-composition";
import { createTheme } from "@webiny/lexical-theme";
import { $createLinkNode, $isLinkNode } from "@webiny/lexical-nodes";
import { RichTextEditor } from "~/components/Editor/RichTextEditor.js";
import { LexicalEditorConfig } from "~/components/LexicalEditorConfig/LexicalEditorConfig.js";
import { StaticToolbar } from "~/components/Toolbar/StaticToolbar.js";
import { FloatingToolbar } from "~/components/Toolbar/FloatingToolbar.js";
import { LinkAction } from "~/components/ToolbarActions/LinkAction.js";
import { LinkPlugin } from "~/plugins/LinkPlugin/LinkPlugin.js";
import { FloatingLinkEditorPlugin } from "../FloatingLinkEditorPlugin.js";
import type { LinkFormProps } from "../types.js";

// An SVG import has no `ReactComponent` in tests.
vi.mock("@webiny/icons/link.svg", () => ({ ReactComponent: () => <svg /> }));

// jsdom doesn't lay out: a range has no boxes.
const box = () => new DOMRect(100, 300, 60, 20);
Range.prototype.getBoundingClientRect = box;
const boxes = () => [box()] as unknown as DOMRectList;

const theme = createTheme({ colors: [], typography: {}, lexicalTokenPrefix: "lx", fontSizes: [] });
const editorRef: { current: LexicalEditor | null } = { current: null };
let onChange = vi.fn();
let saveForm: (() => void) | null = null;

const LinkForm = ({ linkData, onSave, removeLink, isNewLink }: LinkFormProps) => {
    const save = () => onSave({ ...linkData, url: "https://www.webiny.com" });
    saveForm = save;

    return (
        <div data-testid={"form"} data-url={linkData.url} data-new={Boolean(isNewLink)}>
            <button onClick={save}>Save</button>
            <button onClick={removeLink}>Remove</button>
            {createPortal(<button>Portaled option</button>, document.body)}
        </div>
    );
};

interface Options {
    linkForm?: boolean;
    floating?: boolean;
}

const renderEditor = async ({ linkForm = true, floating = false }: Options = {}) => {
    render(
        <CompositionProvider>
            <LexicalEditorConfig>
                <LexicalEditorConfig.ToolbarElement name={"link"} element={<LinkAction />} />
                <LexicalEditorConfig.ToolbarContainer
                    type={floating ? "floating" : "static"}
                    element={floating ? <FloatingToolbar /> : <StaticToolbar />}
                />
                <LexicalEditorConfig.Plugin name={"link"} element={<LinkPlugin />} />
                {linkForm ? (
                    <LexicalEditorConfig.Plugin
                        name={"floatingLinkEditor"}
                        element={<FloatingLinkEditorPlugin LinkForm={LinkForm} />}
                    />
                ) : null}
            </LexicalEditorConfig>
            <RichTextEditor value={null} theme={theme} onChange={onChange}>
                <EditorRefPlugin editorRef={editorRef} />
            </RichTextEditor>
            <button>Elsewhere</button>
        </CompositionProvider>
    );
    await waitFor(() => expect(editorRef.current).not.toBeNull());
    await screen.findByText("Elsewhere");
    await update(() => {
        $getRoot()
            .clear()
            .append(
                $createParagraphNode().append(
                    $createTextNode("Contact us or "),
                    $createLinkNode("/about").append($createTextNode("read more"))
                ),
                $createParagraphNode()
            );
    });
    // `onChange` is debounced.
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    onChange.mockClear();
};

const update = (fn: () => void) =>
    act(async () => {
        editorRef.current!.update(fn, { discrete: true });
    });

// The popover opens for an existing link after a short delay.
const settle = () => act(() => new Promise(resolve => setTimeout(resolve, 80)));

const selectText = async (index: number, from: number, to: number) => {
    await update(() => {
        ($getRoot().getAllTextNodes()[index] as TextNode).select(from, to);
    });
};

const getLinks = () =>
    editorRef.current!.getEditorState().read(() =>
        $getRoot()
            .getAllTextNodes()
            .flatMap(node => {
                const parent = node.getParent();
                return $isLinkNode(parent) ? [[node.getTextContent(), parent.getURL()]] : [];
            })
    );

const insertLink = async () => {
    fireEvent.click(await screen.findByLabelText("Insert link"));
    await settle();
};

const existingLink = ["read more", "/about"];

const expectContentUnchanged = async () => {
    // `onChange` is debounced by 300ms.
    await act(() => new Promise(resolve => setTimeout(resolve, 400)));
    expect(onChange).not.toHaveBeenCalled();
    expect(getLinks()).toEqual([existingLink]);
};

const getForm = () => screen.queryByTestId("form");
const getHighlight = () => document.querySelector<HTMLElement>(".new-link-highlight");

const openNewLink = async () => {
    await selectText(0, 0, 7);
    await insertLink();
    expect(getForm()?.dataset).toMatchObject({ url: "https://", new: "true" });
};

describe("FloatingLinkEditorPlugin", () => {
    beforeEach(() => {
        // A new one each time: the previous editor's debounced `onChange` can still fire.
        onChange = vi.fn();
        Range.prototype.getClientRects = boxes;
    });

    afterEach(cleanup);

    describe("a new link", () => {
        it("opens the form without changing the content, and highlights the text", async () => {
            await renderEditor();
            await openNewLink();

            expect(getHighlight()).not.toBeNull();
            await expectContentUnchanged();
        });

        it("adds the link on save, and closes the form", async () => {
            await renderEditor();
            await openNewLink();

            fireEvent.click(screen.getByText("Save"));
            await settle();

            expect(getLinks()).toEqual([["Contact", "https://www.webiny.com"], existingLink]);
            // The selection is inside a link now, but that doesn't open the form again.
            expect(getForm()).toBeNull();
            expect(getHighlight()).toBeNull();
        });

        it("opens the form for the saved link once the selection moves inside it", async () => {
            await renderEditor();
            await openNewLink();
            fireEvent.click(screen.getByText("Save"));
            await settle();

            await selectText(0, 2, 2);
            await settle();

            expect(getForm()?.dataset).toMatchObject({
                url: "https://www.webiny.com",
                new: "false"
            });
        });

        it("adds nothing when the form is cancelled, and focuses the editor", async () => {
            await renderEditor();
            await openNewLink();

            fireEvent.click(screen.getByText("Remove"));
            await settle();

            expect(getForm()).toBeNull();
            expect(getHighlight()).toBeNull();
            expect(document.activeElement).toBe(editorRef.current!.getRootElement());
            await expectContentUnchanged();
        });

        it("adds nothing when the user presses outside the form", async () => {
            await renderEditor();
            await openNewLink();

            fireEvent.pointerDown(screen.getByText("Save"));
            fireEvent.pointerDown(screen.getByText("Portaled option"));
            expect(getForm()).not.toBeNull();

            fireEvent.pointerDown(screen.getByText("Elsewhere"));
            expect(getForm()).toBeNull();
            expect(getHighlight()).toBeNull();
            await expectContentUnchanged();
        });

        it("closes the form when the selection changes", async () => {
            await renderEditor();
            await openNewLink();

            await selectText(0, 8, 10);

            expect(getForm()).toBeNull();
            await expectContentUnchanged();
        });

        it("adds nothing when a slow form saves after the selection has moved", async () => {
            await renderEditor();
            await openNewLink();
            const saveLater = saveForm!;

            await selectText(0, 8, 10);
            expect(getForm()).toBeNull();
            await act(async () => saveLater());

            await expectContentUnchanged();
        });

        it("moves the highlight with the text when the window is resized", async () => {
            await renderEditor();
            await openNewLink();
            expect(getHighlight()?.style.top).toBe("300px");

            Range.prototype.getClientRects = () =>
                [new DOMRect(100, 340, 60, 20)] as unknown as DOMRectList;
            fireEvent(window, new Event("resize"));

            expect(document.querySelectorAll(".new-link-highlight")).toHaveLength(1);
            expect(getHighlight()?.style.top).toBe("340px");

            fireEvent.click(screen.getByText("Remove"));
            fireEvent(window, new Event("resize"));
            expect(getHighlight()).toBeNull();
        });

        it("doesn't open the form where there's nothing to link", async () => {
            await renderEditor();
            await update(() => {
                $getRoot().getLastChild()!.selectEnd();
            });
            await insertLink();

            expect(getForm()).toBeNull();
        });

        it("hides the floating toolbar while the form is open, and lets it show again after cancel", async () => {
            await renderEditor({ floating: true });
            await openNewLink();

            expect(screen.queryByLabelText("Insert link")).toBeNull();

            const selectionChanged = vi.fn(() => false);
            editorRef.current!.registerCommand(
                SELECTION_CHANGE_COMMAND,
                selectionChanged,
                COMMAND_PRIORITY_LOW
            );
            fireEvent.click(screen.getByText("Remove"));
            await settle();

            // What brings the toolbar back. jsdom drops the selection on focus, so it has no text to
            // show the toolbar for.
            expect(selectionChanged).toHaveBeenCalled();
        });
    });

    it("opens the existing link's form from the toolbar button, and keeps its URL", async () => {
        await renderEditor();
        await selectText(1, 2, 2);
        await insertLink();

        expect(getForm()?.dataset).toMatchObject({ url: "/about", new: "false" });
        await expectContentUnchanged();
    });

    it("inserts a placeholder link in an editor without a link form", async () => {
        await renderEditor({ linkForm: false });
        await selectText(0, 0, 7);
        await insertLink();

        expect(getLinks()).toEqual([["Contact", "https://"], existingLink]);
    });
});
