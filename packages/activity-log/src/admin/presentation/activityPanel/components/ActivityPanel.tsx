import React from "react";
import { useEffect } from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { useContentEntryFormPresenter } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import { useSidebarPanel } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import { RevisionsListFeature } from "@webiny/app-headless-cms/presentation/contentEntries/revisionsList/feature.js";
import { isActivityLogEnabled } from "~/shared/isActivityLogEnabled.js";
import { ContentEntryFormToActivityEntryMapper } from "../ContentEntryFormToActivityEntryMapper.js";
import { ActivityPanelFeature } from "../feature.js";
import { ActivityPanelToolbar } from "./ActivityPanelToolbar.js";
import { ActivityTimeline } from "./ActivityTimeline.js";

/**
 * The activity panel's body, in the entry editor's sidebar.
 *
 * Beside the form rather than over it: activity is read next to the field it describes. It is
 * closed until the reader opens it.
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
    const hidden = !isActivityLogEnabled(formPresenter.vm.model);
    // An entry that is not saved has no activity yet, so the button waits for the first save.
    const panel = useSidebarPanel({
        hidden,
        disabled: vm.available ? null : "Save the entry to see its activity"
    });

    useEffect(() => {
        presenter.follow(() => {
            return ContentEntryFormToActivityEntryMapper.toEntry(formPresenter.vm, revisions.vm);
        });

        return () => presenter.dispose();
    }, [presenter, formPresenter, revisions]);

    // The sidebar decides when the panel is open; the presenter fetches and polls only then.
    useEffect(() => {
        if (panel.isOpen) {
            presenter.show();
        } else {
            presenter.hide();
        }
    }, [panel.isOpen, presenter]);

    if (!vm.available) {
        return null;
    }

    let timeline: React.ReactNode = null;

    if (vm.mounted) {
        timeline = <ActivityTimeline presenter={presenter} />;
    }

    return (
        <aside className={"flex h-full min-h-0 flex-col bg-neutral-base"}>
            <ActivityPanelToolbar presenter={presenter} />
            <div className={"min-h-0 flex-1"}>{timeline}</div>
        </aside>
    );
});
