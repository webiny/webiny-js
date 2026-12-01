import React, { useEffect } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { CollapsibleSidePanel, CollapsibleSidePanelHeader } from "@webiny/admin-ui";
import {
    SplitView,
    LeftPanel,
    RightPanel
} from "@webiny/app-admin/components/SplitView/SplitView.js";
import { usePreviewDomain } from "@webiny/frontend-settings/exports/admin.js";
import { ContentEntryFormContent } from "~/presentation/contentEntries/views/layout/ContentEntryFormContent.js";
import { useContentEntryFormPresenter } from "~/presentation/contentEntries/form/useContentEntryFormPresenter.js";
import { PreviewPane } from "./PreviewPane.js";
import { PreviewDomainStatus } from "./PreviewDomainStatus.js";
import { useLivePreviewPresenter } from "./useLivePreviewPresenter.js";
import { usePanelOpen } from "~/presentation/contentEntries/views/usePanelOpen.js";
import { getPatternRefFieldIds, getRefValues, withRefValues } from "./resolvePreviewUrl.js";

export const PreviewDecorator = ContentEntryFormContent.createDecorator(Original => {
    return createReactiveComponent(
        (props: React.HTMLAttributes<HTMLDivElement> & { width?: string }) => {
            const presenter = useContentEntryFormPresenter();
            const livePreview = useLivePreviewPresenter();
            const model = presenter.vm.model;
            const previewPath = model?.settings?.previewPath as string | undefined;
            const domain = usePreviewDomain();
            const [previewOpen, setPreviewOpen] = usePanelOpen("cms-entry-editor/preview-panel");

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
                    // Inside the split view the pane sets the width, and its resize handle draws
                    // the border.
                    fill={previewOpen}
                    bordered={!previewOpen}
                    onExpand={() => setPreviewOpen(true)}
                    className={"h-full bg-neutral-base"}
                >
                    <div className={"flex h-full flex-col bg-neutral-base px-sm pb-md"}>
                        <div className={"shrink-0 pt-sm"}>
                            <CollapsibleSidePanelHeader
                                label={"Preview"}
                                side={"right"}
                                onCollapse={() => setPreviewOpen(false)}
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

            if (!previewOpen) {
                return (
                    <div className={"flex h-full"}>
                        <div className={"min-w-0 flex-1 overflow-y-auto bg-neutral-light"}>
                            {formContent}
                        </div>
                        {preview}
                    </div>
                );
            }

            return (
                <SplitView namespace={"cms-live-preview"} className="h-full">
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
