import React from "react";
import { observer } from "mobx-react-lite";
import { Button } from "@webiny/admin-ui";
import { ButtonGroup } from "@webiny/admin-ui";
import { HeaderBar } from "@webiny/admin-ui";
import { Heading } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { useRouter } from "@webiny/app/router.js";
import { ReactComponent as ChevronLeftIcon } from "@webiny/icons/chevron_left.svg";
import { ReactComponent as LanguageIcon } from "@webiny/icons/language.svg";
import { ReactComponent as ScheduleIcon } from "@webiny/icons/schedule.svg";
import { ReactComponent as SettingsIcon } from "@webiny/icons/settings.svg";
import { Routes } from "~/admin/routes.js";
import type { IMenuEditorPresenter } from "../abstractions.js";
import { DisabledWithReason } from "../../components/DisabledWithReason.js";
import { SHARED_REASONS } from "../../sharedReasons.js";
import { STATUS_TAGS } from "../../statusTag.js";
import { BuildStatusControl } from "./BuildStatusControl.js";
import { MenuActionsMenu } from "./MenuActionsMenu.js";
import { CopySyncControls } from "./CopySyncControls.js";
import { LanguageSwitcher } from "./LanguageSwitcher.js";

const TOOLBAR_ACTIONS_LABEL = "Editor actions";
const BACK_TEXT = "Back to menus";
const MENU_SETTINGS_TEXT = "Menu settings";
// Decision 5; its place in the toolbar is a designer question.
const LANGUAGE_COPIES_TEXT = "Language copies";

export interface EditorToolbarProps {
    presenter: IMenuEditorPresenter;
}

/** Disabled with the list's reason while the group is being duplicated (Decision 12). */
const LanguageCopiesButton = observer(({ presenter }: EditorToolbarProps) => {
    const duplicating = presenter.vm.duplicating;
    const button = (
        <Button
            variant={"ghost"}
            size={"sm"}
            icon={<LanguageIcon />}
            text={LANGUAGE_COPIES_TEXT}
            disabled={duplicating}
            onClick={() => presenter.openLanguageCopies()}
        />
    );
    if (!duplicating) {
        return button;
    }
    return <DisabledWithReason reason={SHARED_REASONS.duplicating}>{button}</DisabledWithReason>;
});

const PublishButton = observer(({ presenter }: EditorToolbarProps) => {
    const reason = presenter.vm.publishDisabledReason;
    const button = (
        <Button
            variant={"primary"}
            size={"sm"}
            text={"Publish"}
            disabled={reason !== null}
            onClick={() => void presenter.publish()}
        />
    );
    if (reason === null) {
        return button;
    }
    return <DisabledWithReason reason={reason}>{button}</DisabledWithReason>;
});

/**
 * The editor's toolbar (`Main` artboard): back, title, status, language switcher; build status,
 * Revisions, Menu settings, Language copies (7e Decision 5), Save, Publish and a copy's ⋯ (A63).
 * The title is the draft title, or the loaded one while the draft title is blank (`vm.title`, 7d
 * Decision 9); it is edited in the menu settings drawer, whose button shows the Tag "<n> errors"
 * while the title or a menu setting has a save issue. Read-only has no Save (Decision 17).
 */
export const EditorToolbar = observer(({ presenter }: EditorToolbarProps) => {
    const { goToRoute } = useRouter();
    const { vm } = presenter;
    const { errorCount, errorCountText } = presenter.menuSettings.vm;
    const status = STATUS_TAGS[vm.status];
    // A menu without copies shows the switcher only when it has a language (Decision 18).
    const showLanguages = vm.language !== null || vm.languageOptions.length > 1;

    return (
        <HeaderBar
            start={
                // `Main` artboard: back, title, status, then the language switcher right after
                // them.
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
                    {/* The sync mode and "Sync now" of a copy (7f Decision 9). */}
                    <CopySyncControls presenter={presenter.copyEditor} />
                </div>
            }
            end={
                // `ButtonGroup` spaces the build status, its action and the toolbar buttons evenly.
                <ButtonGroup label={TOOLBAR_ACTIONS_LABEL} size={"sm"}>
                    <BuildStatusControl presenter={presenter} />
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
                    {/* Detach (copies), Duplicate as new menu, Delete menu (Decision 1). */}
                    <MenuActionsMenu presenter={presenter} />
                </ButtonGroup>
            }
        />
    );
});
