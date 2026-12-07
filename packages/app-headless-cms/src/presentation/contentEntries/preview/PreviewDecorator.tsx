import React, { useEffect, useRef, useState } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { cn, CollapsibleSidePanel, CollapsibleSidePanelHeader } from "@webiny/admin-ui";
import { ReactComponent as FormIcon } from "@webiny/icons/edit_note.svg";
import { ReactComponent as PreviewIcon } from "@webiny/icons/visibility.svg";
import {
    SplitView,
    LeftPanel,
    RightPanel
} from "@webiny/app-admin/components/SplitView/SplitView.js";
import { usePanelRef } from "@webiny/app-admin/components/ResizablePanels/index.js";
import { usePreviewDomain } from "@webiny/frontend-settings/exports/admin.js";
import { ContentEntryFormContent } from "~/presentation/contentEntries/views/layout/ContentEntryFormContent.js";
import { useContentEntryFormPresenter } from "~/presentation/contentEntries/form/useContentEntryFormPresenter.js";
import { PreviewPane } from "./PreviewPane.js";
import { PreviewDomainStatus } from "./PreviewDomainStatus.js";
import { useLivePreviewPresenter } from "./useLivePreviewPresenter.js";
import { usePanelOpen } from "~/presentation/contentEntries/views/usePanelOpen.js";
import { getPatternRefFieldIds, getRefValues, withRefValues } from "./resolvePreviewUrl.js";

/** `SidePanelRail`'s width: what a pane shrinks to while collapsed. */
const COLLAPSED_SIZE = 45;
/** How long the panes slide when one opens or closes. Matches `CollapsibleSidePanel`. */
const SLIDE_MS = 200;

export const PreviewDecorator = ContentEntryFormContent.createDecorator(Original => {
    return createReactiveComponent(
        (props: React.HTMLAttributes<HTMLDivElement> & { width?: string }) => {
            const presenter = useContentEntryFormPresenter();
            const livePreview = useLivePreviewPresenter();
            const model = presenter.vm.model;
            const previewPath = model?.settings?.previewPath as string | undefined;
            const domain = usePreviewDomain();
            const [previewOpen, setPreviewOpen] = usePanelOpen("cms-entry-editor/preview-panel");
            const previewPanel = usePanelRef();
            const [formOpen, setFormOpen] = usePanelOpen("cms-entry-editor/form-panel");
            const formPanel = usePanelRef();
            // The panes animate only while one is opened or closed, not while dragging.
            const [sliding, setSliding] = useState(false);
            const slideTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
            // False until the saved open states are applied to the panes on mount.
            const restored = useRef(false);

            const form = presenter.vm.form;
            const entry = presenter.vm.entry;
            const formValues = form ? (form.getData() as Record<string, unknown>) : null;
            const entryData = formValues ? { ...entry, values: formValues } : null;

            const refFieldIds =
                previewPath && model ? getPatternRefFieldIds(previewPath, model.fields) : [];
            const refs = formValues ? getRefValues(formValues, refFieldIds) : [];
            const refsKey = refs.map(ref => ref.id).join(",");

            useEffect(() => {
                if (refs.length > 0) {
                    livePreview.loadRefValues(refs);
                }
            }, [refsKey]);

            // The split view restores its own saved layout, which can disagree with the saved
            // open states (another window size, a cleared layout). The open states win. Both panes
            // collapsed leaves nothing to look at, so the form opens if both were saved closed.
            useEffect(() => {
                const preview = previewPanel.current;
                const form = formPanel.current;
                const formClosed = !formOpen && previewOpen;
                if (preview && !previewOpen && !preview.isCollapsed()) {
                    preview.collapse();
                }
                if (form && formClosed && !form.isCollapsed()) {
                    form.collapse();
                }
                if (form && !formClosed && form.isCollapsed()) {
                    form.expand();
                }
                restored.current = true;
                return () => {
                    if (slideTimeout.current) {
                        clearTimeout(slideTimeout.current);
                    }
                };
            }, []);

            /*
             * The pane itself opens and closes, and `onResize` reports the result. So each pane is
             * one tree, open or closed: the preview keeps its iframe, the form its state, and the
             * width change can animate. Collapsing one pane opens the other if it was collapsed.
             */
            const slide = (pane: "form" | "preview", open: boolean) => {
                const panel = pane === "form" ? formPanel.current : previewPanel.current;
                const other = pane === "form" ? previewPanel.current : formPanel.current;
                if (!panel) {
                    return;
                }
                if (slideTimeout.current) {
                    clearTimeout(slideTimeout.current);
                }
                setSliding(true);
                slideTimeout.current = setTimeout(() => setSliding(false), SLIDE_MS);
                if (open) {
                    panel.expand();
                    return;
                }
                if (other?.isCollapsed()) {
                    other.expand();
                }
                panel.collapse();
            };

            const onResize = () => {
                if (!restored.current) {
                    return;
                }
                const previewCollapsed = previewPanel.current?.isCollapsed() ?? false;
                if (previewCollapsed === previewOpen) {
                    setPreviewOpen(!previewCollapsed);
                }
                const formCollapsed = formPanel.current?.isCollapsed() ?? false;
                if (formCollapsed === formOpen) {
                    setFormOpen(!formCollapsed);
                }
            };

            if (!previewPath) {
                return <Original {...props} />;
            }

            // Only the preview URL gets the referenced values; the iframe receives the raw form data.
            const urlEntryData = entryData
                ? withRefValues(entryData, refFieldIds, livePreview.vm.refValues)
                : null;

            const entryId = entry?.id || "new";

            const formPane = (
                <CollapsibleSidePanel
                    open={formOpen}
                    label={"Form"}
                    side={"left"}
                    icon={<FormIcon />}
                    // The pane sets the width, and its resize handle draws the border.
                    fill={true}
                    bordered={false}
                    onExpand={() => slide("form", true)}
                    className={"h-full bg-neutral-base"}
                >
                    <div className={"flex h-full flex-col bg-neutral-base"}>
                        <div className={"shrink-0 px-sm pt-sm"}>
                            <CollapsibleSidePanelHeader
                                label={"Form"}
                                side={"left"}
                                icon={<FormIcon />}
                                onCollapse={() => slide("form", false)}
                                className={"px-sm"}
                            />
                        </div>
                        <div className={"min-h-0 flex-1 overflow-y-auto"}>
                            {/*
                             * The card is white on the white pane, so its padding is the margin:
                             * 16px, in line with the header's label, to leave the nested blocks room.
                             */}
                            <Original
                                {...props}
                                width={"100%"}
                                className={"p-0 [&>div]:px-md [&>div]:pt-sm"}
                            />
                        </div>
                    </div>
                </CollapsibleSidePanel>
            );

            const preview = (
                <CollapsibleSidePanel
                    open={previewOpen}
                    label={"Preview"}
                    side={"right"}
                    icon={<PreviewIcon />}
                    // The pane sets the width, and its resize handle draws the border.
                    fill={true}
                    bordered={false}
                    onExpand={() => slide("preview", true)}
                    className={"h-full bg-neutral-base"}
                >
                    <div className={"flex h-full flex-col bg-neutral-base px-sm pb-md"}>
                        <div className={"shrink-0 pt-sm"}>
                            <CollapsibleSidePanelHeader
                                label={"Preview"}
                                side={"right"}
                                icon={<PreviewIcon />}
                                onCollapse={() => slide("preview", false)}
                                className={"px-sm"}
                            />
                        </div>
                        <div className={"flex min-h-0 flex-1 flex-col px-sm"}>
                            {domain.previewDomain ? (
                                <PreviewPane
                                    domain={domain.previewDomain}
                                    settingsDomain={
                                        domain.isOverridden ? domain.settingsDomain : null
                                    }
                                    onResetDomain={domain.unsetPreviewDomain}
                                    previewPath={previewPath}
                                    entryId={entryId}
                                    entryData={entryData}
                                    urlEntryData={urlEntryData}
                                />
                            ) : (
                                <PreviewDomainStatus error={domain.error} onRetry={domain.retry} />
                            )}
                        </div>
                    </div>
                </CollapsibleSidePanel>
            );

            return (
                <SplitView
                    namespace={"cms-live-preview"}
                    className={cn(
                        "h-full",
                        sliding &&
                            "[&>[data-panel]]:transition-[flex-grow] [&>[data-panel]]:duration-200 [&>[data-panel]]:ease-in-out"
                    )}
                >
                    {/*
                     * The form keeps at least 420px, so when the comments panel opens beside the
                     * split, the preview gives up its width first.
                     */}
                    <LeftPanel
                        span={6}
                        minSize={420}
                        collapsible={true}
                        collapsedSize={COLLAPSED_SIZE}
                        panelRef={formPanel}
                        onResize={onResize}
                        className="overflow-hidden"
                    >
                        {formPane}
                    </LeftPanel>
                    <RightPanel
                        span={6}
                        minSize={"20%"}
                        collapsible={true}
                        collapsedSize={COLLAPSED_SIZE}
                        panelRef={previewPanel}
                        onResize={onResize}
                        className="overflow-hidden"
                        style={{ overflowY: "hidden" }}
                    >
                        {preview}
                    </RightPanel>
                </SplitView>
            );
        }
    );
});
