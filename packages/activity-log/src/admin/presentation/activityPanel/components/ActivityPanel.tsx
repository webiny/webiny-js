import React from "react";
import { useEffect } from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { CollapsibleSidePanel } from "@webiny/admin-ui";
import { CollapsibleSidePanelHeader } from "@webiny/admin-ui";
import { useContentEntryFormPresenter } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import { RevisionsListFeature } from "@webiny/app-headless-cms/presentation/contentEntries/revisionsList/feature.js";
import { ReactComponent as HistoryIcon } from "@webiny/icons/history.svg";
import { ContentEntryFormToActivityEntryMapper } from "../ContentEntryFormToActivityEntryMapper.js";
import { ActivityPanelFeature } from "../feature.js";
import { ActivityPanelToolbar } from "./ActivityPanelToolbar.js";
import { ActivityTimeline } from "./ActivityTimeline.js";

/** The comments panel's width, so the two read as one pair when a reader switches between them. */
const WIDTH = 384;

/**
 * The activity panel, on the right of the entry editor.
 *
 * Beside the form rather than over it: activity is read next to the field it describes. It
 * collapses to a rail like the editor's other panels, and is collapsed until the reader opens it.
 *
 * The timeline mounts on the first open and not before. An entry's history is the feature's most
 * expensive read, so it waits for a deliberate click, and stays mounted afterwards so the panel
 * keeps its place and its scroll when it closes and opens again.
 */
export const ActivityPanel = createReactiveComponent(() => {
    const formPresenter = useContentEntryFormPresenter();
    const { presenter: revisions } = useFeature(RevisionsListFeature);
    const { presenter } = useFeature(ActivityPanelFeature);
    const { vm } = presenter;

    useEffect(() => {
        presenter.follow(() => {
            return ContentEntryFormToActivityEntryMapper.toEntry(formPresenter.vm, revisions.vm);
        });

        return () => presenter.dispose();
    }, [presenter, formPresenter, revisions]);

    if (!vm.available) {
        return null;
    }

    let timeline: React.ReactNode = null;

    if (vm.mounted) {
        timeline = <ActivityTimeline presenter={presenter} />;
    }

    return (
        <CollapsibleSidePanel
            open={vm.open}
            label={"Activity"}
            side={"right"}
            icon={<HistoryIcon />}
            width={WIDTH}
            bordered={true}
            onExpand={() => presenter.show()}
            className={"h-full bg-neutral-base"}
        >
            <aside className={"flex h-full min-h-0 flex-col bg-neutral-base"}>
                <div className={"shrink-0 p-sm pb-0"}>
                    <CollapsibleSidePanelHeader
                        label={"Activity"}
                        side={"right"}
                        icon={<HistoryIcon />}
                        onCollapse={() => presenter.hide()}
                        className={"px-sm"}
                    />
                </div>
                <ActivityPanelToolbar presenter={presenter} />
                <div className={"min-h-0 flex-1"}>{timeline}</div>
            </aside>
        </CollapsibleSidePanel>
    );
});
