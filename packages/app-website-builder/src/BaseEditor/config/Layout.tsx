import React, { useEffect, useRef, useState } from "react";
import { BannerBar } from "@webiny/app-admin";
import { makeDecoratable } from "@webiny/react-composition";
import { EditorConfig } from "./EditorConfig.js";
import { useReservedUISpace } from "~/BaseEditor/hooks/useReservedUISpace.js";
import { useDocumentEditor } from "~/DocumentEditor/index.js";

export const Layout = makeDecoratable("EditorLayout", () => {
    const editor = useDocumentEditor();
    const containerRef = useRef<HTMLDivElement>(null);
    const [outsideHeight, setOutsideHeight] = useState(0);

    useReservedUISpace((dimensions, outside) => {
        editor.updateEditor(state => {
            state.uiReservedSpace = dimensions;
        });
        setOutsideHeight(outside.height);
    }, containerRef);

    useEffect(() => {
        const currentOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = currentOverflow;
        };
    }, []);

    /*
     * The editor takes the whole window: the body does not scroll while it is open (see above).
     * The bars above the editor, marked with `data-affects-preview="height"`, are left out:
     * `--wb-editor-reserved-height` is their height, so the editor fits below them. They are the
     * admin's banner bar, whose element is always there because its size is what is observed, and
     * any that an app adds itself.
     */
    return (
        <>
            <div data-affects-preview={"height"}>
                <BannerBar />
            </div>
            <div
                ref={containerRef}
                className={
                    "flex h-[calc(100vh-var(--wb-editor-reserved-height,0px))] flex-col overflow-hidden"
                }
                style={{ ["--wb-editor-reserved-height" as string]: `${outsideHeight}px` }}
            >
                <EditorConfig.Ui.TopBar />
                {/*
                 * The rest of the window, so a panel's long content scrolls inside it rather than
                 * stretching the row past the window and pushing the breadcrumb bar out of view.
                 */}
                <div className={"flex min-h-0 flex-1 flex-row"}>
                    <EditorConfig.Ui.Panels side={"left"} />
                    {/*
                     * `relative`: the breadcrumb bar sits at its foot, as wide as the panels leave it.
                     * `min-w-0`: the canvas is sized in pixels after a panel has moved, so while a panel
                     * animates open this column must give way, or the row overflows and pushes the
                     * panels beyond it off the window until the canvas catches up.
                     */}
                    <div className={"relative min-w-0 flex-auto overflow-hidden"}>
                        <EditorConfig.Ui.Content />
                    </div>
                    <EditorConfig.Ui.Panels />
                </div>
                <EditorConfig.Ui.Elements group={"overlays"} />
            </div>
        </>
    );
});
