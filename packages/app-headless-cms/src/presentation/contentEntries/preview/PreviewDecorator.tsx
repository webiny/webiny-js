import React, { useEffect, useRef, useState } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { cn, CollapsibleSidePanel, CollapsibleSidePanelHeader } from "@webiny/admin-ui";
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

/** `SidePanelRail`'s width: what the preview pane shrinks to while collapsed. */
const COLLAPSED_SIZE = 45;
/** How long the panes slide when the preview opens or closes. Matches `CollapsibleSidePanel`. */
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
            // The panes animate only while the preview is opened or closed, not while dragging.
            const [sliding, setSliding] = useState(false);
            const slideTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
            // False until the saved open state is applied to the pane on mount.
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
            // open state (another window size, a cleared layout). The open state wins.
            useEffect(() => {
                const panel = previewPanel.current;
                if (panel && !previewOpen && !panel.isCollapsed()) {
                    panel.collapse();
                }
                restored.current = true;
                return () => {
                    if (slideTimeout.current) {
                        clearTimeout(slideTimeout.current);
                    }
                };
            }, []);

            /*
             * The pane itself opens and closes, and `onResize` reports the result. So the preview is
             * one tree, open or closed: it keeps its iframe, and the width change can animate.
             */
            const slide = (open: boolean) => {
                const panel = previewPanel.current;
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
                } else {
                    panel.collapse();
                }
            };

            const onPreviewResize = () => {
                if (!restored.current) {
                    return;
                }
                const collapsed = previewPanel.current?.isCollapsed() ?? false;
                if (collapsed === previewOpen) {
                    setPreviewOpen(!collapsed);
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

            const formContent = <Original {...props} width={"100%"} className={"px-lg pb-lg"} />;

            const preview = (
                <CollapsibleSidePanel
                    open={previewOpen}
                    label={"Preview"}
                    side={"right"}
                    // The pane sets the width, and its resize handle draws the border.
                    fill={true}
                    bordered={false}
                    onExpand={() => slide(true)}
                    className={"h-full bg-neutral-base"}
                >
                    <div className={"flex h-full flex-col bg-neutral-base px-sm pb-md"}>
                        <div className={"shrink-0 pt-sm"}>
                            <CollapsibleSidePanelHeader
                                label={"Preview"}
                                side={"right"}
                                onCollapse={() => slide(false)}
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
                    <LeftPanel span={5} minSize={420} className="bg-neutral-light overflow-y-auto">
                        {formContent}
                    </LeftPanel>
                    <RightPanel
                        span={7}
                        minSize={"20%"}
                        collapsible={true}
                        collapsedSize={COLLAPSED_SIZE}
                        panelRef={previewPanel}
                        onResize={onPreviewResize}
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
