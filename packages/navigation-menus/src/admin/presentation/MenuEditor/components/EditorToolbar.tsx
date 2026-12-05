import React from "react";
import { observer } from "mobx-react-lite";
import { Button, HeaderBar, Heading, IconButton, Tag } from "@webiny/admin-ui";
import { useRouter } from "@webiny/app/router.js";
import { ReactComponent as ArrowBackIcon } from "@webiny/icons/arrow_back.svg";
import { ReactComponent as HistoryIcon } from "@webiny/icons/history.svg";
import { Routes } from "~/admin/routes.js";
import type { IMenuEditorPresenter } from "../abstractions.js";
import { DisabledWithReason } from "../../MenuList/components/DisabledWithReason.js";
import { STATUS_TAGS } from "../../statusTag.js";
import { BuildStatusControl } from "./BuildStatusControl.js";
import { LanguageSwitcher } from "./LanguageSwitcher.js";

const BACK_TEXT = "Back to menus";

export interface EditorToolbarProps {
    presenter: IMenuEditorPresenter;
}

const PublishButton = observer(({ presenter }: EditorToolbarProps) => {
    const reason = presenter.vm.publishDisabledReason;
    const button = (
        <Button
            variant={"primary"}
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
                <>
                    <IconButton
                        icon={<ArrowBackIcon />}
                        variant={"ghost"}
                        aria-label={BACK_TEXT}
                        onClick={() => goToRoute(Routes.List)}
                    />
                    <Heading level={5}>{vm.title}</Heading>
                    <Tag variant={status.variant} content={status.text} />
                    {showLanguages ? <LanguageSwitcher presenter={presenter} /> : null}
                </>
            }
            end={
                <>
                    <BuildStatusControl presenter={presenter} />
                    <Button
                        variant={"ghost"}
                        icon={<HistoryIcon />}
                        text={"Revisions"}
                        onClick={() => void presenter.revisions.show()}
                    />
                    {vm.readOnly ? null : (
                        <Button
                            variant={"secondary"}
                            text={"Save"}
                            disabled={!vm.dirty || vm.saving}
                            onClick={() => void presenter.save()}
                        />
                    )}
                    <PublishButton presenter={presenter} />
                </>
            }
        />
    );
});
