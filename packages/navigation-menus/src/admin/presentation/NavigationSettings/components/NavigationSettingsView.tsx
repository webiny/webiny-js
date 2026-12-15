import React from "react";
import { useCallback } from "react";
import { useEffect } from "react";
import { useMemo } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { EmptyState } from "@webiny/admin-ui";
import { Icon } from "@webiny/admin-ui";
import { OverlayLoader } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { DiContainerProvider } from "@webiny/app";
import { useContainer } from "@webiny/app";
import { useFeature } from "@webiny/app";
import { LeftPanel } from "@webiny/app-admin/components/SplitView/index.js";
import { RightPanel } from "@webiny/app-admin/components/SplitView/index.js";
import { SplitView } from "@webiny/app-admin/components/SplitView/index.js";
import { SimpleForm } from "@webiny/app-admin/components/SimpleForm/index.js";
import { SimpleFormContent } from "@webiny/app-admin/components/SimpleForm/index.js";
import { SimpleFormFooter } from "@webiny/app-admin/components/SimpleForm/index.js";
import { SimpleFormHeader } from "@webiny/app-admin/components/SimpleForm/index.js";
import { ReactComponent as SettingsIcon } from "@webiny/icons/settings.svg";
import { NavigationMenusWithConfig } from "~/admin/config/NavigationMenusConfig.js";
import { useNavigationMenusConfig } from "~/admin/config/useNavigationMenusConfig.js";
import { EffectiveBaseUrl } from "~/admin/domain/settings/EffectiveBaseUrl.js";
import { useEditorLeaveGuard } from "../../MenuEditor/components/useEditorLeaveGuard.js";
import { useEditorNotifier } from "../../MenuEditor/components/useEditorNotifier.js";
import { SettingsSectionsView } from "../../Settings/components/SettingsSectionsView.js";
import type { NavigationSettingsPresenter } from "../abstractions.js";
import { NavigationSettingsPresenterFeature } from "../feature.js";
import { CodeChangedAlert } from "./CodeChangedAlert.js";
import { SettingsScopeList } from "./SettingsScopeList.js";
import { SettingsStaleDialog } from "./SettingsStaleDialog.js";

const LOAD_ERROR_TITLE = "The navigation settings couldn't be loaded.";
const BASE_URL_TEXT = "Base URL is not set, so menu URLs are relative.";
const SET_BASE_URL_TEXT = "Set base URL";
const LEAVE_CONTENT = "Your changes to the navigation settings will be lost.";
const FORM_DESCRIPTION =
    "Empty values come from site-wide. Menus and single nodes can override these.";
const SETTINGS_ICON_LABEL = "Settings";
const SAVING_TEXT = "Saving…";
const SAVE_TEXT = "Save";
const CANCEL_TEXT = "Cancel";
const SPLIT_VIEW_NAMESPACE = "navigationMenus.settings";
// A cap in pixels: the panel still shrinks on small screens.
const LEFT_PANEL_MAX_SIZE = 300;

interface ScreenProps {
    presenter: NavigationSettingsPresenter.Interface;
}

export interface NavigationSettingsViewProps {
    /** The scope to select after the load, from the route; site-wide when null or unknown. */
    scope: string | null;
}

/** The base URL warning and the issues that belong to no row. */
const ScreenAlerts = createReactiveComponent(({ presenter }: ScreenProps) => {
    const { vm } = presenter;
    let actions: React.ReactNode = undefined;
    if (vm.canEdit) {
        actions = (
            <Alert.Action
                text={SET_BASE_URL_TEXT}
                onClick={() => presenter.focusSetting(EffectiveBaseUrl.KEY)}
            />
        );
    }
    return (
        <>
            {vm.baseUrlMissing ? (
                <Alert type={"warning"} variant={"subtle"} size={"sm"} actions={actions}>
                    {BASE_URL_TEXT}
                </Alert>
            ) : null}
            {vm.generalErrors.length > 0 ? (
                <Alert type={"danger"}>
                    {vm.generalErrors.map(message => (
                        <div key={message}>{message}</div>
                    ))}
                </Alert>
            ) : null}
        </>
    );
});

const ScopeForm = createReactiveComponent(({ presenter }: ScreenProps) => {
    const { vm } = presenter;
    const onFocused = useCallback(() => presenter.focusDone(), [presenter]);
    return (
        <SimpleForm size={"lg"}>
            <SimpleFormHeader
                className={"bg-neutral-base"}
                title={
                    // A `span`: the title sits inside the header's heading element.
                    <span className={"flex items-center gap-sm"}>
                        <Icon label={SETTINGS_ICON_LABEL} icon={<SettingsIcon />} />
                        {vm.title}
                    </span>
                }
            />
            <SimpleFormContent className={"flex flex-col gap-lg bg-neutral-base"}>
                <Text size={"sm"} className={"text-neutral-strong"}>
                    {FORM_DESCRIPTION}
                </Text>
                <ScreenAlerts presenter={presenter} />
                <SettingsSectionsView
                    sections={vm.sections}
                    columnsFor={key => presenter.columnsFor(key)}
                    inputFor={key => presenter.inputFor(key)}
                    contextFor={key => presenter.contextFor(key)}
                    levelLabel={level => presenter.levelLabel(level)}
                    onChange={(key, value) => presenter.setValue(key, value)}
                    onSet={key => presenter.setOwn(key)}
                    onReset={key => presenter.reset(key)}
                    focusKey={vm.focusKey}
                    onFocused={onFocused}
                    onRetrySegments={prefix => void presenter.retrySegments(prefix)}
                    segmentList={{
                        canEdit: vm.canEdit,
                        openKey: vm.openSegmentItem,
                        filter: vm.segmentFilter,
                        search: vm.segmentSearch,
                        onOpen: key => presenter.openSegmentItem(key),
                        onDone: () => presenter.doneSegmentItem(),
                        onCancel: () => presenter.cancelSegmentItem(),
                        onUseDefaults: () => presenter.useDefaultsForSegmentItem(),
                        onFilter: filter => presenter.setSegmentFilter(filter),
                        onSearch: search => presenter.setSegmentSearch(search)
                    }}
                />
            </SimpleFormContent>
            <SimpleFormFooter className={"bg-neutral-base"}>
                <Button
                    variant={"secondary"}
                    text={CANCEL_TEXT}
                    disabled={!vm.dirty || !vm.canEdit || vm.saving}
                    onClick={() => presenter.cancel()}
                />
                <Button
                    variant={"primary"}
                    text={SAVE_TEXT}
                    disabled={!vm.dirty || !vm.canEdit || vm.saving}
                    onClick={() => void presenter.save()}
                />
            </SimpleFormFooter>
        </SimpleForm>
    );
});

const NavigationSettingsContent = createReactiveComponent(
    ({ scope }: NavigationSettingsViewProps) => {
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

/** The navigation settings screen: a transient presenter in a child container per visit. */
export const NavigationSettingsView = ({ scope }: NavigationSettingsViewProps) => {
    const container = useContainer();

    const scopedContainer = useMemo(() => {
        const child = container.createChildContainer();
        NavigationSettingsPresenterFeature.register(child);
        return child;
    }, [container]);

    return (
        <NavigationMenusWithConfig>
            <DiContainerProvider container={scopedContainer}>
                <NavigationSettingsContent scope={scope} />
            </DiContainerProvider>
        </NavigationMenusWithConfig>
    );
};
