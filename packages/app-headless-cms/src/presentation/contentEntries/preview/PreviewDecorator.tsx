import React from "react";
import { useEffect } from "react";
import { useState } from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { cn } from "@webiny/admin-ui";
import { CollapsibleSidePanel } from "@webiny/admin-ui";
import { CollapsibleSidePanelHeader } from "@webiny/admin-ui";
import { SegmentedControl } from "@webiny/admin-ui";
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
import { FormPaneHeader } from "~/presentation/contentEntries/views/FormPaneHeader.js";
import { useContentEntryFormPresenter } from "~/presentation/contentEntries/form/useContentEntryFormPresenter.js";
import { CompareModeFeature } from "~/presentation/contentEntries/compareMode/feature.js";
import { CompareView } from "~/presentation/contentEntries/compareMode/CompareView.js";
import { revisionLabel } from "~/presentation/contentEntries/compareMode/revisionLabel.js";
import type { CmsContentEntryRevision } from "~/types.js";
import { PreviewPane } from "./PreviewPane.js";
import { PreviewDomainStatus } from "./PreviewDomainStatus.js";
import { useLivePreviewPresenter } from "./useLivePreviewPresenter.js";
import { usePreviewPanesPresenter } from "./panes/usePreviewPanesPresenter.js";
import { getPatternRefFieldIds, getRefValues, withRefValues } from "./resolvePreviewUrl.js";

/** `SidePanelRail`'s width: what the form pane shrinks to while collapsed. */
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
            // The revision the preview renders while compare mode is on.
            const [previewSide, setPreviewSide] = useState<"baseline" | "current">("current");

            const form = presenter.vm.form;
            const entry = presenter.vm.entry;
            const formValues = form ? (form.getData() as Record<string, unknown>) : null;
            const baselineForm = comparing ? compareMode.vm.baselineForm : null;
            const baseline = baselineForm
                ? compareMode.vm.baselineOptions.find(
                      revision => revision.id === compareMode.vm.baselineRevisionId
                  )
                : undefined;
            const showsBaseline = previewSide === "baseline" && !!baselineForm;
            const previewValues = showsBaseline
                ? (baselineForm.getData() as Record<string, unknown>)
                : formValues;
            const entryData = previewValues ? { ...entry, values: previewValues } : null;

            // Compare mode starts on the open revision each time.
            useEffect(() => {
                setPreviewSide("current");
            }, [comparing]);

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

            if (!previewPath) {
                return <Original {...props} />;
            }

            /*
             * Only the preview URL gets the referenced values; the iframe receives the raw form data.
             * The URL always comes from the open revision, so switching revisions does not reload
             * the page.
             */
            const urlEntryData = formValues
                ? withRefValues(
                      { ...entry, values: formValues },
                      refFieldIds,
                      livePreview.vm.refValues
                  )
                : null;

            const entryId = entry?.id || "new";

            const previewShown = panes.vm.previewOpen;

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
                        <FormPaneHeader onCollapse={() => panes.collapse("form")} />
                        {/*
                         * Compare mode puts the baseline next to the form, inside this pane, when
                         * the pane is wide enough for both.
                         */}
                        <CompareView className={"min-h-0"}>
                            <div className={"min-h-0 flex-1 overflow-y-auto bg-neutral-light"}>
                                {/*
                                 * The header stays white; the body is gray with the form as a white card
                                 * in it. 16px around the card and 16px inside it at the sides, to leave
                                 * the nested blocks room. The card is the last child; the notice above it
                                 * keeps the card's outer width.
                                 */}
                                <Original
                                    {...props}
                                    width={"100%"}
                                    className={"p-md [&>div:last-child]:px-md"}
                                />
                            </div>
                        </CompareView>
                    </div>
                </CollapsibleSidePanel>
            );

            const preview = (
                <CollapsibleSidePanel
                    open={previewShown}
                    label={"Preview"}
                    side={"right"}
                    icon={<PreviewIcon />}
                    // The pane sets the width, and its resize handle draws the border.
                    fill={true}
                    bordered={false}
                    onExpand={() => panes.open("preview")}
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
                        {baseline && form ? (
                            // Lines up with the compare toolbar beside it, which takes back the
                            // header's 8px the same way.
                            <div className={"-mt-sm flex h-[48px] shrink-0 items-center px-sm"}>
                                <SegmentedControl
                                    variant={"dimmed"}
                                    fullWidth={true}
                                    items={[
                                        { value: "baseline", label: revisionLabel(baseline) },
                                        {
                                            value: "current",
                                            label: entry?.meta
                                                ? revisionLabel({
                                                      meta: entry.meta
                                                  } as CmsContentEntryRevision)
                                                : "Current"
                                        }
                                    ]}
                                    value={showsBaseline ? "baseline" : "current"}
                                    onChange={value =>
                                        setPreviewSide(
                                            value === "baseline" ? "baseline" : "current"
                                        )
                                    }
                                    aria-label={"Revision in the preview"}
                                />
                            </div>
                        ) : null}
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
                        panes.vm.sliding &&
                            "[&>[data-panel]]:transition-[flex-grow] [&>[data-panel]]:duration-200 [&>[data-panel]]:ease-in-out",
                        // A closed preview is 0px wide, so its resize handle would sit against the
                        // sidebar's border and double it.
                        !previewShown && "[&>[role=separator]]:hidden"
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
                        /*
                         * Hiding the handle is not enough: the split view also resizes from the
                         * edge between its panels. A closed preview opens only from its button.
                         * The preview panel itself stays enabled, or collapsing the form could not
                         * expand it.
                         */
                        resizeDisabled={!previewShown}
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
                        // Closed, the preview leaves no rail: the sidebar's button opens it.
                        collapsedSize={0}
                        panelRef={previewPanel}
                        onResize={() => panes.syncFromPanes()}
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
