import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Grid } from "@webiny/admin-ui";
import { Link } from "@webiny/admin-ui";
import { Loader } from "@webiny/admin-ui";
import { Separator } from "@webiny/admin-ui";
import { useRouter } from "@webiny/app/router.js";
import { Routes } from "~/admin/routes.js";
import { InheritedSettingField } from "~/admin/presentation/Settings/components/InheritedSettingField.js";
import type { MenuSettingsPresenter } from "~/admin/presentation/MenuEditor/MenuSettings/abstractions.js";
import type { NodeFormPresenter } from "~/admin/presentation/MenuEditor/NodeForm/abstractions.js";
import { MissingSettingText } from "~/admin/presentation/MenuEditor/NodeForm/MissingSettingText.js";
import type { OpenSettingsLevel } from "~/admin/presentation/Settings/OpenSettingsLevel.js";

const SECTION_TEXT = "URL";
const OPEN_SETTINGS_TEXT = "Open settings";
const TRY_AGAIN_TEXT = "Try again";

export interface NodeOverridesSectionProps {
    nodeForm: NodeFormPresenter.Interface;
    menuSettings: MenuSettingsPresenter.Interface;
}

export const NodeOverridesSection = createReactiveComponent(
    ({ nodeForm, menuSettings }: NodeOverridesSectionProps) => {
        const { goToRoute, getLink } = useRouter();
        const vm = nodeForm.vm.overrides;
        if (!vm) {
            return null;
        }
        const openSettings = vm.canOpenSettings ? (
            <Link
                to={getLink(Routes.Settings)}
                onClick={event => {
                    event.preventDefault();
                    goToRoute(Routes.Settings);
                }}
            >
                {OPEN_SETTINGS_TEXT}
            </Link>
        ) : null;
        let openLevel: OpenSettingsLevel = null;
        if (vm.canOpenSettings) {
            openLevel = scope => goToRoute(Routes.Settings, { scope });
        }
        return (
            <Grid.Column span={12}>
                <div className={"flex flex-col gap-sm"}>
                    <Separator variant={"accent"} labelPosition={"start"}>
                        {SECTION_TEXT}
                    </Separator>
                    <div className={"flex flex-col gap-md"}>
                        {vm.loading ? <Loader /> : null}
                        {vm.error ? (
                            <Alert
                                type={"danger"}
                                actions={
                                    <Alert.Action
                                        text={TRY_AGAIN_TEXT}
                                        onClick={() => menuSettings.retry()}
                                    />
                                }
                            >
                                {vm.error}
                            </Alert>
                        ) : null}
                        {vm.missing.map(missing => (
                            <Alert key={`${missing.segment}/${missing.field}`} type={"warning"}>
                                {MissingSettingText.of(missing)} {openSettings}
                            </Alert>
                        ))}
                        {vm.rows.map(row => (
                            <InheritedSettingField
                                key={row.key}
                                row={row}
                                input={nodeForm.inputFor(row.key)}
                                context={nodeForm.contextFor(row.key)}
                                levelLabel={level => menuSettings.levelLabel(level)}
                                onOpenLevel={openLevel}
                                onChange={(key, value) => nodeForm.setOverride(key, value)}
                                onSet={key => nodeForm.setOwnOverride(key)}
                                onReset={key => nodeForm.setOverride(key, undefined)}
                            />
                        ))}
                    </div>
                </div>
            </Grid.Column>
        );
    }
);
