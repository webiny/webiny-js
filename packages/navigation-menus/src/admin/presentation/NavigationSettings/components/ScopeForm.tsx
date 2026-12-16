import React from "react";
import { useCallback } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Icon } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { SimpleForm } from "@webiny/app-admin/components/SimpleForm/index.js";
import { SimpleFormContent } from "@webiny/app-admin/components/SimpleForm/index.js";
import { SimpleFormFooter } from "@webiny/app-admin/components/SimpleForm/index.js";
import { SimpleFormHeader } from "@webiny/app-admin/components/SimpleForm/index.js";
import { ReactComponent as SettingsIcon } from "@webiny/icons/settings.svg";
import { SettingsSectionsView } from "~/admin/presentation/Settings/components/SettingsSectionsView.js";
import type { NavigationSettingsPresenter } from "~/admin/presentation/NavigationSettings/abstractions.js";
import { ScreenAlerts } from "./ScreenAlerts.js";

const FORM_DESCRIPTION =
    "Empty values come from site-wide. Menus and single nodes can override these.";
const SETTINGS_ICON_LABEL = "Settings";
const SAVE_TEXT = "Save";
const CANCEL_TEXT = "Cancel";

export interface ScopeFormProps {
    presenter: NavigationSettingsPresenter.Interface;
}

export const ScopeForm = createReactiveComponent(({ presenter }: ScopeFormProps) => {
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
