import React from "react";
import { observer } from "mobx-react-lite";
import { Button, ButtonGroup, Grid, HeaderBar, Heading, IconButton, Tag } from "@webiny/admin-ui";
import { useRouter } from "@webiny/app/router.js";
import { ReactComponent as ChevronLeftIcon } from "@webiny/icons/chevron_left.svg";
import { ReactComponent as ScheduleIcon } from "@webiny/icons/schedule.svg";
import { Routes } from "~/admin/routes.js";
import type { IMenuEditorPresenter } from "../abstractions.js";
import { DisabledWithReason } from "../../MenuList/components/DisabledWithReason.js";
import { STATUS_TAGS } from "../../statusTag.js";
import { BuildStatusControl } from "./BuildStatusControl.js";
import { LanguageSwitcher } from "./LanguageSwitcher.js";

const TOOLBAR_ACTIONS_LABEL = "Editor actions";
const BACK_TEXT = "Back to menus";

export interface EditorToolbarProps {
    presenter: IMenuEditorPresenter;
}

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
 * Revisions, Save and Publish. The title is not editable in 7b (7d). Read-only has no Save
 * (Decision 17).
 */
export const EditorToolbar = observer(({ presenter }: EditorToolbarProps) => {
    const { goToRoute } = useRouter();
    const { vm } = presenter;
    const status = STATUS_TAGS[vm.status];
    // A menu without copies shows the switcher only when it has a language (Decision 18).
    const showLanguages = vm.language !== null || vm.languageOptions.length > 1;

    return (
        <HeaderBar
            start={
                // A 12-column `Grid` (`Main` artboard): back, title and status, then the language
                // switcher right after them, in its own column (the `Select` fills its column).
                <Grid gap={"small"} className={"w-full items-center"}>
                    <Grid.Column span={showLanguages ? 8 : 12}>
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
                        </div>
                    </Grid.Column>
                    {showLanguages ? (
                        <Grid.Column span={4}>
                            <LanguageSwitcher presenter={presenter} />
                        </Grid.Column>
                    ) : null}
                </Grid>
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
                </ButtonGroup>
            }
        />
    );
});
