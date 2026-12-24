import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { act, cleanup, render } from "@testing-library/react";
import type { LexicalEditor } from "lexical";
import { $createParagraphNode, $createTextNode, $getRoot } from "lexical";
import { LexicalComposer } from "@lexical/react/LexicalComposer";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { EditorRefPlugin } from "@lexical/react/LexicalEditorRefPlugin";
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { createTheme } from "@webiny/lexical-theme";
import { allNodes } from "@webiny/lexical-nodes";
import { RichTextEditorProvider } from "~/context/RichTextEditorContext.js";
import { StateHandlingPlugin } from "./StateHandlingPlugin.js";

const theme = createTheme({ colors: [], typography: {}, lexicalTokenPrefix: "lx", fontSizes: [] });

const editorRef: { current: LexicalEditor | null } = { current: null };

const Editor = (props: { value: string | null; onChange: (value: string) => void }) => {
    return (
        <LexicalComposer
            // The editor's own nodes: stored values use Webiny's node types, like "wby-paragraph".
            initialConfig={{
                namespace: "test",
                nodes: [...allNodes],
                onError: e => console.error(e)
            }}
        >
            <RichTextEditorProvider theme={theme}>
                <RichTextPlugin
                    contentEditable={<ContentEditable />}
                    ErrorBoundary={LexicalErrorBoundary}
                />
                <EditorRefPlugin editorRef={editorRef} />
                <StateHandlingPlugin value={props.value} onChange={props.onChange} />
            </RichTextEditorProvider>
        </LexicalComposer>
    );
};

/** Replaces the editor content and waits past the plugin's 300ms debounce. */
const type = async (text: string) => {
    await act(async () => {
        editorRef.current!.update(() => {
            const paragraph = $createParagraphNode();
            if (text) {
                paragraph.append($createTextNode(text));
            }
            $getRoot().clear().append(paragraph);
        });
        await vi.advanceTimersByTimeAsync(400);
    });
};

const textOf = (value: string) => {
    return editorRef.current!.parseEditorState(value).read(() => $getRoot().getTextContent());
};

describe("StateHandlingPlugin", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it("emits the empty state when a field that started empty is typed into and then cleared", async () => {
        // Like the admin form: `onChange` keeps its identity, and the saved value comes back as `value`.
        const onChange = vi.fn();
        const { rerender } = render(<Editor value={null} onChange={onChange} />);

        await type("Hello");
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(textOf(onChange.mock.lastCall![0])).toBe("Hello");

        rerender(<Editor value={onChange.mock.lastCall![0]} onChange={onChange} />);

        await type("");
        expect(onChange).toHaveBeenCalledTimes(2);
        expect(textOf(onChange.mock.lastCall![0])).toBe("");
    });

    it("emits nothing when it loads a stored value, even one the editor serializes differently", async () => {
        // A stored value with spaces after the colons, as an API client or a seed script writes it.
        // The editor serializes it without them, which must not count as a change.
        const stored = JSON.stringify(
            {
                root: {
                    children: [
                        {
                            children: [
                                {
                                    detail: 0,
                                    format: 0,
                                    mode: "normal",
                                    style: "",
                                    text: "Stored",
                                    type: "text",
                                    version: 1
                                }
                            ],
                            direction: "ltr",
                            format: "",
                            indent: 0,
                            type: "paragraph",
                            version: 1
                        }
                    ],
                    direction: "ltr",
                    format: "",
                    indent: 0,
                    type: "root",
                    version: 1
                }
            },
            null,
            1
        );
        const onChange = vi.fn();
        render(<Editor value={stored} onChange={onChange} />);
        await act(async () => {
            await vi.advanceTimersByTimeAsync(1000);
        });

        expect(textOf(JSON.stringify(editorRef.current!.getEditorState().toJSON()))).toBe("Stored");
        expect(onChange).not.toHaveBeenCalled();

        await type("Edited");
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(textOf(onChange.mock.lastCall![0])).toBe("Edited");
    });

    it("emits nothing for an empty field nobody typed into", async () => {
        const onChange = vi.fn();
        render(<Editor value={null} onChange={onChange} />);

        await type("");

        expect(onChange).not.toHaveBeenCalled();
    });
});
