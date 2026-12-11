import React from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { cn } from "@webiny/admin-ui";
import { CollapsibleSidePanel } from "@webiny/admin-ui";
import { CollapsibleSidePanelHeader } from "@webiny/admin-ui";
import { ReactComponent as FormIcon } from "@webiny/icons/edit_note.svg";
import { ReactComponent as PreviewIcon } from "@webiny/icons/visibility.svg";
import { ReactComponent as CompareIcon } from "@webiny/icons/difference.svg";
import {
    SplitView,
    LeftPanel,
    RightPanel
} from "@webiny/app-admin/components/SplitView/SplitView.js";
import { usePanelRef } from "@webiny/app-admin/components/ResizablePanels/index.js";
import { usePreviewDomain } from "@webiny/frontend-settings/exports/admin.js";
import { ContentEntryFormContent } from "~/presentation/contentEntries/views/layout/ContentEntryFormContent.js";
import { useContentEntryFormPresenter } from "~/presentation/contentEntries/form/useContentEntryFormPresenter.js";
import { CompareModeFeature } from "~/presentation/contentEntries/compareMode/feature.js";
import { ChangesView } from "~/presentation/contentEntries/compareMode/changes/ChangesView.js";
import { PreviewPane } from "./PreviewPane.js";
import { PreviewDomainStatus } from "./PreviewDomainStatus.js";
import { useLivePreviewPresenter } from "./useLivePreviewPresenter.js";
import { usePreviewPanesPresenter } from "./panes/usePreviewPanesPresenter.js";
import { getPatternRefFieldIds, getRefValues, withRefValues } from "./resolvePreviewUrl.js";

/** `SidePanelRail`'s width: what a pane shrinks to while collapsed. */
const COLLAPSED_SIZE = 45;

export const PreviewDecorator = ContentEntryFormContent.createDecorator(Original => {
    return createReactiveComponent(
        (props: React.HTMLAttributes<HTMLDivElement> & { width?: string }) => {
            const presenter = useContentEntryFormPresenter();
            const livePreview = useLivePreviewPresenter();
            const model = presenter.vm.model;
            const previewPath = model?.settings?.previewPath as string | undefined;
            const domain = usePreviewDomain();
            const panes = usePreviewPanesPresenter();
            const formPanel = usePanelRef();
            const previewPanel = usePanelRef();
            const { presenter: compareMode } = useFeature(CompareModeFeature);
            const comparing = compareMode.vm.enabled;
            const reclosePreview = useRef(false);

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

            /*
             * Each pane opens and closes itself, and `onResize` reports the result. So each pane is
             * one tree, open or closed: the preview keeps its iframe, the form its state, and the
             * width change can animate. `PreviewPanesPresenter` holds the rules.
             */
            useEffect(() => {
                panes.attach(formPanel.current, previewPanel.current);
                return () => panes.detach();
            }, []);

            /*
             * Compare mode takes the preview's pane, next to the form, and the preview shrinks to its
             * rail. A collapsed pane opens for it, and collapses again when compare mode ends.
             */
            useEffect(() => {
                if (!previewPath) {
                    return;
                }
                if (comparing) {
                    if (!panes.vm.previewOpen) {
                        reclosePreview.current = true;
                        panes.open("preview");
                    }
                    return;
                }
                if (reclosePreview.current) {
                    reclosePreview.current = false;
                    panes.collapse("preview");
                }
            }, [comparing]);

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
                    open={panes.vm.formOpen}
                    label={"Form"}
                    side={"left"}
                    icon={<FormIcon />}
                    // The pane sets the width, and its resize handle draws the border.
                    fill={true}
                    bordered={false}
                    onExpand={() => panes.open("form")}
                    className={"h-full bg-neutral-base"}
                >
                    <div className={"flex h-full flex-col bg-neutral-base"}>
                        <div className={"shrink-0 px-sm pt-sm"}>
                            <CollapsibleSidePanelHeader
                                label={"Form"}
                                side={"left"}
                                icon={<FormIcon />}
                                onCollapse={() => panes.collapse("form")}
                                className={"px-sm"}
                            />
                        </div>
                        <div className={"min-h-0 flex-1 overflow-y-auto bg-neutral-light"}>
                            {/*
                             * The header stays white; the body is gray with the form as a white card
                             * in it. 16px around the card and 16px inside it at the sides, to leave
                             * the nested blocks room.
                             */}
                            <Original {...props} width={"100%"} className={"p-md [&>div]:px-md"} />
                        </div>
                    </div>
                </CollapsibleSidePanel>
            );

            const preview = (
                <CollapsibleSidePanel
                    open={panes.vm.previewOpen && !comparing}
                    label={"Preview"}
                    side={"right"}
                    icon={<PreviewIcon />}
                    // The pane sets the width, and its resize handle draws the border.
                    fill={true}
                    bordered={false}
                    onExpand={() => {
                        // Opening the preview ends compare mode, and the pane stays open for it.
                        reclosePreview.current = false;
                        compareMode.disable();
                        panes.open("preview");
                    }}
                    className={"h-full bg-neutral-base"}
                >
                    <div className={"flex h-full flex-col bg-neutral-base px-sm pb-md"}>
                        <div className={"shrink-0 pt-sm"}>
                            <CollapsibleSidePanelHeader
                                label={"Preview"}
                                side={"right"}
                                icon={<PreviewIcon />}
                                onCollapse={() => panes.collapse("preview")}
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

            let compare: React.ReactNode = null;
            if (comparing) {
                const header = (
                    <CollapsibleSidePanelHeader
                        label={"Changes"}
                        side={"right"}
                        icon={<CompareIcon />}
                        onCollapse={() => compareMode.disable()}
                        className={"px-sm"}
                    />
                );
                compare = <ChangesView header={header} />;
            }

            /*
             * The preview stays at the same place in the tree whether compare mode is on or off, so
             * its iframe is not loaded again.
             */
            const sidePane = (
                <div className={"flex h-full"}>
                    <div
                        className={
                            comparing
                                ? "min-w-0 flex-1 border-r-sm border-r-neutral-dimmed"
                                : "hidden"
                        }
                    >
                        {compare}
                    </div>
                    <div className={comparing ? "w-[45px] flex-none" : "min-w-0 flex-1"}>
                        {preview}
                    </div>
                </div>
            );

            return (
                <SplitView
                    namespace={"cms-live-preview"}
                    className={cn(
                        "h-full",
                        panes.vm.sliding &&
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
                        onResize={() => panes.syncFromPanes()}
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
                        onResize={() => {
                            panes.syncFromPanes();
                            // Dragging the pane shut while comparing ends compare mode.
                            if (comparing && previewPanel.current?.isCollapsed()) {
                                reclosePreview.current = false;
                                compareMode.disable();
                            }
                        }}
                        className="overflow-hidden"
                        style={{ overflowY: "hidden" }}
                    >
                        {sidePane}
                    </RightPanel>
                </SplitView>
            );
        }
    );
});
