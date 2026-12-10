import React from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { FormView } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { CollapsibleSidePanel } from "@webiny/admin-ui";
import { CollapsibleSidePanelHeader } from "@webiny/admin-ui";
import { Loader } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ReactComponent as CompareIcon } from "@webiny/icons/difference.svg";
import { statuses } from "~/admin/constants.js";
import type { CmsContentEntryRevision } from "~/types.js";
import { usePanelOpen } from "../views/usePanelOpen.js";
import { CompareModeFeature } from "./feature.js";
import { CompareHighlightProvider } from "./CompareHighlightProvider.js";
import { CompareModePanelActions } from "./CompareModePanelActions.js";

const WIDTH = 440;

const statusLabels: Record<string, string> = statuses;

const revisionLabel = (revision: CmsContentEntryRevision): string => {
    const status = statusLabels[revision.meta.status] || revision.meta.status;
    return `v${revision.meta.version} (${status})`;
};

/**
 * The right panel of the entry editor in compare mode. It shows the baseline revision read-only,
 * with its changed fields marked, so it can be read beside the form. It is empty while compare
 * mode is off.
 */
export const ComparePanel = createReactiveComponent(() => {
    const { presenter } = useFeature(CompareModeFeature);
    const [open, setOpen] = usePanelOpen("cms-entry-editor/compare-panel");
    const { vm } = presenter;

    if (!vm.enabled) {
        return null;
    }

    let picker: React.ReactNode = null;
    if (vm.baselineOptions.length > 0) {
        const options = vm.baselineOptions.map(revision => ({
            value: revision.id,
            label: revisionLabel(revision)
        }));
        picker = (
            <Select
                label={"Compared with"}
                size={"md"}
                value={vm.baselineRevisionId ?? undefined}
                placeholder={"Pick a revision"}
                onChange={value => presenter.selectBaseline(value)}
                options={options}
            />
        );
    }

    let summary: React.ReactNode = null;
    if (vm.diff && !vm.diff.hasChanges) {
        summary = (
            <Text size={"sm"} className={"text-neutral-muted"}>
                The revisions have the same values.
            </Text>
        );
    }

    let actions: React.ReactNode = null;
    if (vm.baselineRevisionId && vm.currentRevisionId) {
        actions = (
            <CompareModePanelActions
                baselineRevisionId={vm.baselineRevisionId}
                currentRevisionId={vm.currentRevisionId}
            />
        );
    }

    let content: React.ReactNode;
    if (vm.error) {
        content = <Alert type={"danger"}>{vm.error}</Alert>;
    } else if (!vm.baselineRevisionId) {
        content = (
            <Text size={"sm"} className={"text-neutral-muted"}>
                This entry has no other revision to compare with.
            </Text>
        );
    } else if (vm.loading || !vm.baselineForm) {
        content = <Loader size={"md"} />;
    } else {
        content = (
            // `inert`: the baseline is shown for reading. Its fields take no input and no focus.
            <div inert={true} data-testid={"cms.compare-panel.baseline"}>
                <CompareHighlightProvider diff={vm.diff} side={"baseline"}>
                    <FormView name={"ContentEntryCompareBaseline"} form={vm.baselineForm} />
                </CompareHighlightProvider>
            </div>
        );
    }

    return (
        <CollapsibleSidePanel
            open={open}
            label={"Compare"}
            side={"right"}
            icon={<CompareIcon />}
            width={WIDTH}
            bordered={true}
            onExpand={() => setOpen(true)}
            className={"h-full bg-neutral-base"}
        >
            <div className={"flex h-full w-[440px] flex-col bg-neutral-base"}>
                <div className={"shrink-0 p-sm pb-0"}>
                    <CollapsibleSidePanelHeader
                        label={"Compare"}
                        side={"right"}
                        icon={<CompareIcon />}
                        onCollapse={() => setOpen(false)}
                        className={"px-sm"}
                    />
                </div>
                <div className={"flex shrink-0 flex-col gap-sm px-md pb-md"}>
                    {picker}
                    {summary}
                    {actions}
                </div>
                <div className={"min-h-0 flex-1 overflow-y-auto px-md pb-md pl-lg"}>{content}</div>
            </div>
        </CollapsibleSidePanel>
    );
});
