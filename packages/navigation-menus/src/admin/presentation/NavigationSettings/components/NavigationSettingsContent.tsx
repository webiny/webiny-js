import React from "react";
import { useEffect } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { EmptyState } from "@webiny/admin-ui";
import { OverlayLoader } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app";
import { LeftPanel } from "@webiny/app-admin/components/SplitView/index.js";
import { RightPanel } from "@webiny/app-admin/components/SplitView/index.js";
import { SplitView } from "@webiny/app-admin/components/SplitView/index.js";
import { useNavigationMenusConfig } from "~/admin/config/useNavigationMenusConfig.js";
import { useEditorLeaveGuard } from "~/admin/presentation/MenuEditor/components/useEditorLeaveGuard.js";
import { useEditorNotifier } from "~/admin/presentation/MenuEditor/components/useEditorNotifier.js";
import { NavigationSettingsPresenterFeature } from "~/admin/presentation/NavigationSettings/feature.js";
import { CodeChangedAlert } from "./CodeChangedAlert.js";
import { ScopeForm } from "./ScopeForm.js";
import { SettingsScopeList } from "./SettingsScopeList.js";
import { SettingsStaleDialog } from "./SettingsStaleDialog.js";

const LOAD_ERROR_TITLE = "The navigation settings couldn't be loaded.";
const LEAVE_CONTENT = "Your changes to the navigation settings will be lost.";
const SAVING_TEXT = "Saving…";
const SPLIT_VIEW_NAMESPACE = "navigationMenus.settings";
// A cap in pixels: the panel still shrinks on small screens.
const LEFT_PANEL_MAX_SIZE = 300;

export interface NavigationSettingsContentProps {
    /** The scope to select after the load, from the route; site-wide when null or unknown. */
    scope: string | null;
}

export const NavigationSettingsContent = createReactiveComponent(
    ({ scope }: NavigationSettingsContentProps) => {
        const { presenter } = useFeature(NavigationSettingsPresenterFeature);
        const notifier = useEditorNotifier();
        const { settingsFields } = useNavigationMenusConfig();

        useEffect(() => {
            presenter.setNotifier(notifier);
        }, [presenter, notifier]);

        useEffect(() => {
            presenter.setRegistrations(settingsFields);
        }, [presenter, settingsFields]);

        // One presenter per visit: the scope's container is made once. A new route scope loads again.
        useEffect(() => {
            void presenter.init({ scope });
        }, [presenter, scope]);

        useEffect(() => {
            return () => presenter.dispose();
        }, [presenter]);

        const { vm } = presenter;
        useEditorLeaveGuard(vm.dirty, LEAVE_CONTENT);

        if (vm.loading) {
            return <OverlayLoader />;
        }
        if (vm.loadError) {
            return <EmptyState title={LOAD_ERROR_TITLE} description={vm.loadError} />;
        }

        return (
            <div className={"flex flex-col h-full"}>
                <CodeChangedAlert presenter={presenter} />
                <SplitView namespace={SPLIT_VIEW_NAMESPACE} className={"flex-1 min-h-0"}>
                    <LeftPanel span={4} maxSize={LEFT_PANEL_MAX_SIZE}>
                        <SettingsScopeList presenter={presenter} />
                    </LeftPanel>
                    <RightPanel span={8} className={"bg-neutral-subtle"}>
                        <ScopeForm presenter={presenter} />
                    </RightPanel>
                </SplitView>
                <SettingsStaleDialog presenter={presenter} />
                {/* A save blocks the screen until it returns. */}
                {vm.saving ? <OverlayLoader text={SAVING_TEXT} /> : null}
            </div>
        );
    }
);
