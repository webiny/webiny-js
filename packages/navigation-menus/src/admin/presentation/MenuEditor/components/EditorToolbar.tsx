import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { ButtonGroup } from "@webiny/admin-ui";
import { HeaderBar } from "@webiny/admin-ui";
import { Heading } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { useRouter } from "@webiny/app/router.js";
import { ReactComponent as ChevronLeftIcon } from "@webiny/icons/chevron_left.svg";
import { ReactComponent as ScheduleIcon } from "@webiny/icons/schedule.svg";
import { ReactComponent as SettingsIcon } from "@webiny/icons/settings.svg";
import { Routes } from "~/admin/routes.js";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { STATUS_TAGS } from "~/admin/presentation/statusTag.js";
import { BuildStatusControl } from "./BuildStatusControl.js";
import { MenuActionsMenu } from "./MenuActionsMenu.js";
import { CopySyncControls } from "./CopySyncControls.js";
import { LanguageCopiesButton } from "./LanguageCopiesButton.js";
import { LanguageSwitcher } from "./LanguageSwitcher.js";
import { PublishButton } from "./PublishButton.js";

const TOOLBAR_ACTIONS_LABEL = "Editor actions";
const BACK_TEXT = "Back to menus";
const MENU_SETTINGS_TEXT = "Menu settings";
const BACK_TO_LATEST_TEXT = "Back to latest";

export interface EditorToolbarProps {
    presenter: MenuEditorPresenter.Interface;
}

export const EditorToolbar = createReactiveComponent(({ presenter }: EditorToolbarProps) => {
    const { goToRoute } = useRouter();
    const { vm } = presenter;
    const { errorCount, errorCountText } = presenter.menuSettings.vm;
    const status = STATUS_TAGS[vm.status];
    // A menu without copies shows the switcher only when it has a language.
    const showLanguages = vm.language !== null || vm.languageOptions.length > 1;

    return (
        <HeaderBar
            start={
                <div className={"flex items-center gap-sm min-w-0"}>
                    <IconButton
                        icon={<ChevronLeftIcon />}
                        variant={"ghost"}
                        size={"sm"}
                        aria-label={BACK_TEXT}
                        onClick={() => goToRoute(Routes.List)}
                    />
                    <Heading level={5}>{vm.title}</Heading>
                    <Tag variant={status.variant} content={status.text} />
                    {showLanguages ? <LanguageSwitcher presenter={presenter} /> : null}
                    <CopySyncControls presenter={presenter.copyEditor} />
                </div>
            }
            end={
                // `ButtonGroup` spaces the build status, its action and the toolbar buttons evenly.
                <ButtonGroup label={TOOLBAR_ACTIONS_LABEL} size={"sm"}>
                    <BuildStatusControl presenter={presenter} />
                    {vm.viewingRevision ? (
                        <Button
                            variant={"ghost"}
                            size={"sm"}
                            text={BACK_TO_LATEST_TEXT}
                            onClick={() => goToRoute(Routes.Editor, { menuId: vm.menuId })}
                        />
                    ) : null}
                    <Button
                        variant={"ghost"}
                        size={"sm"}
                        icon={<ScheduleIcon />}
                        text={"Revisions"}
                        onClick={() => void presenter.revisions.show()}
                    />
                    <Button
                        variant={"ghost"}
                        size={"sm"}
                        icon={<SettingsIcon />}
                        text={MENU_SETTINGS_TEXT}
                        onClick={() => presenter.menuSettings.open()}
                    />
                    {errorCount > 0 ? (
                        <Tag variant={"destructive-light"} content={errorCountText} />
                    ) : null}
                    <LanguageCopiesButton presenter={presenter} />
                    {vm.readOnly ? null : (
                        <Button
                            variant={"secondary"}
                            size={"sm"}
                            text={"Save"}
                            disabled={!vm.dirty || vm.saving}
                            onClick={() => void presenter.save()}
                        />
                    )}
                    <PublishButton presenter={presenter} />
                    <MenuActionsMenu presenter={presenter} />
                </ButtonGroup>
            }
        />
    );
});
