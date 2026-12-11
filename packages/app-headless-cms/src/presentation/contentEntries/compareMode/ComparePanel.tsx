import React from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { CollapsibleSidePanel } from "@webiny/admin-ui";
import { CollapsibleSidePanelHeader } from "@webiny/admin-ui";
import { ReactComponent as CompareIcon } from "@webiny/icons/difference.svg";
import { useContentEntryFormPresenter } from "~/presentation/contentEntries/form/useContentEntryFormPresenter.js";
import { hasLivePreview } from "~/presentation/contentEntries/preview/hasLivePreview.js";
import { usePanelOpen } from "../views/usePanelOpen.js";
import { CompareModeFeature } from "./feature.js";
import { ChangesView } from "./changes/ChangesView.js";

const WIDTH = 480;

/**
 * The right panel of the entry editor in compare mode, for models without a live preview. With a
 * live preview, `PreviewDecorator` shows the same view inside its split view, next to the form,
 * and this panel stays empty. It is empty while compare mode is off too.
 */
export const ComparePanel = createReactiveComponent(() => {
    const { presenter } = useFeature(CompareModeFeature);
    const formPresenter = useContentEntryFormPresenter();
    const [open, setOpen] = usePanelOpen("cms-entry-editor/compare-panel");

    if (!presenter.vm.enabled || hasLivePreview(formPresenter.vm.model)) {
        return null;
    }

    const header = (
        <CollapsibleSidePanelHeader
            label={"Changes"}
            side={"right"}
            icon={<CompareIcon />}
            onCollapse={() => setOpen(false)}
            className={"px-sm"}
        />
    );

    return (
        <CollapsibleSidePanel
            open={open}
            label={"Changes"}
            side={"right"}
            icon={<CompareIcon />}
            width={WIDTH}
            bordered={true}
            onExpand={() => setOpen(true)}
            className={"h-full bg-neutral-base"}
        >
            <div className={"h-full w-[480px]"}>
                <ChangesView header={header} />
            </div>
        </CollapsibleSidePanel>
    );
});
