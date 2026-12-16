import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Loader } from "@webiny/admin-ui";
import type { MenuSettingsPresenter } from "~/admin/presentation/MenuEditor/MenuSettings/abstractions.js";
import { SettingsSectionsView } from "~/admin/presentation/Settings/components/SettingsSectionsView.js";
import type { OpenSettingsLevel } from "~/admin/presentation/Settings/OpenSettingsLevel.js";

const BASE_URL_TEXT = "Base URL is not set, so menu URLs are relative.";
const TRY_AGAIN_TEXT = "Try again";

export interface MenuSettingsUrlsTabProps {
    presenter: MenuSettingsPresenter.Interface;
    /** Opens the navigation settings of a scope id; null shows no link. */
    onOpenLevel: OpenSettingsLevel;
}

/** The drawer's URLs tab: the menu-scope sections, the base URL warning and the load state. */
export const MenuSettingsUrlsTab = createReactiveComponent(
    ({ presenter, onOpenLevel }: MenuSettingsUrlsTabProps) => {
        const { vm } = presenter;
        if (vm.contextLoading) {
            return <Loader />;
        }
        if (vm.contextError) {
            return (
                <Alert
                    type={"danger"}
                    actions={
                        <Alert.Action text={TRY_AGAIN_TEXT} onClick={() => presenter.retry()} />
                    }
                >
                    {vm.contextError}
                </Alert>
            );
        }
        return (
            <div className={"flex flex-col gap-md"}>
                {vm.baseUrlMissing ? (
                    <Alert type={"warning"} variant={"subtle"} size={"sm"}>
                        {BASE_URL_TEXT}
                    </Alert>
                ) : null}
                <SettingsSectionsView
                    sections={vm.sections}
                    notes={vm.downstream}
                    inputFor={key => presenter.inputFor(key)}
                    contextFor={key => presenter.contextFor(key)}
                    levelLabel={level => presenter.levelLabel(level)}
                    onChange={(key, value) => presenter.setValue(key, value)}
                    onSet={key => presenter.setOwn(key)}
                    onReset={key => presenter.reset(key)}
                    onRetrySegments={prefix => presenter.retrySegments(prefix)}
                    onOpenLevel={onOpenLevel}
                />
            </div>
        );
    }
);
