import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { Messenger } from "@webiny/website-builder-sdk";
import { ViewportManager } from "@webiny/website-builder-sdk";
import { mouseTracker } from "@webiny/website-builder-sdk";
import { useFeature } from "@webiny/app";
import { PreviewConnectionFeature } from "@webiny/frontend-settings/exports/admin.js";
import { useDocumentEditor } from "~/DocumentEditor/index.js";
import { Iframe } from "./Iframe.js";
import { DropZoneManager } from "./DropZoneManager.js";
import { DropZoneManagerProvider } from "./DropZoneManagerProvider.js";
import { KeyboardShortcuts } from "./KeyboardShortcuts.js";
import { Commands } from "~/BaseEditor/index.js";
import { useSelectFromEditor } from "~/BaseEditor/hooks/useSelectFromEditor.js";
import { AwaitIframeUrl } from "~/BaseEditor/defaultConfig/Content/Preview/AwaitIframeUrl.js";
import { PreviewEvents } from "~/BaseEditor/defaultConfig/Content/Preview/PreviewEvents.js";
import { ApplyTheme } from "./ApplyTheme.js";
import { RefreshPreviewOnDomainChange } from "./RefreshPreviewOnDomainChange.js";
import DragPreview from "~/BaseEditor/components/DragPreview/index.js";

export const Preview = () => {
    const editor = useDocumentEditor();
    const [iframeTimestamp, setIframeTimestamp] = useState(Date.now());

    const loadingPreview = useSelectFromEditor(state => state.loadingPreview);
    const { presenter: connection } = useFeature(PreviewConnectionFeature);

    const viewportManager = useMemo(() => {
        return new ViewportManager();
    }, []);

    const previewEvents = useMemo(() => {
        return new PreviewEvents(editor);
    }, []);

    const dropzoneManager = useMemo(() => {
        return new DropZoneManager(mouseTracker);
    }, [mouseTracker]);

    useEffect(() => {
        // On first mount, show loading.
        editor.updateEditor(state => {
            state.loadingPreview = true;
        });

        const offRefreshPreview = editor.registerCommandHandler(Commands.RefreshPreview, () => {
            setIframeTimestamp(Date.now());

            editor.updateEditor(state => {
                // Unset boxes to remove old overlays.
                state.loadingPreview = true;
                state.boxes = {
                    preview: {},
                    editor: {}
                };
            });
        });

        return () => {
            offRefreshPreview();
        };
    }, []);

    useEffect(() => {
        connection.init({
            reload: () => editor.executeCommand(Commands.RefreshPreview)
        });

        return () => {
            connection.dispose();
        };
    }, [connection]);

    // Start various trackers
    useEffect(() => {
        mouseTracker.start();
        dropzoneManager.start();

        return () => {
            dropzoneManager.stop();
            mouseTracker.stop();
            viewportManager.destroy();
            previewEvents.destroy();
        };
    }, [dropzoneManager, mouseTracker]);

    // Update mouse position while dragging
    useEffect(() => {
        const setMousePositionFromDrag = (e: DragEvent) => {
            mouseTracker.setPosition(e.clientX, e.clientY);
        };

        window.addEventListener("dragover", setMousePositionFromDrag);

        return () => {
            window.removeEventListener("dragover", setMousePositionFromDrag);
        };
    }, []);

    const onConnected = useCallback((messenger: Messenger) => {
        connection.markConnected();
        previewEvents.onConnected(messenger);
    }, []);

    return (
        <>
            <ApplyTheme />
            <RefreshPreviewOnDomainChange />
            <DropZoneManagerProvider dropzoneManager={dropzoneManager}>
                <AwaitIframeUrl>
                    {({ url }) => (
                        <Iframe
                            url={url}
                            timestamp={iframeTimestamp}
                            viewportManager={viewportManager}
                            onConnected={onConnected}
                            showLoading={loadingPreview}
                            connection={connection}
                        />
                    )}
                </AwaitIframeUrl>
                <DragPreview />
            </DropZoneManagerProvider>
            <KeyboardShortcuts />
        </>
    );
};
