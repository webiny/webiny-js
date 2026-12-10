import React from "react";
import { observer } from "mobx-react-lite";
import { Alert, Button, ProgressBar, Select, Separator, Tag, Text } from "@webiny/admin-ui";
import type { CopyLineVm, ILanguageCopiesPresenter } from "../abstractions.js";
import type { SyncMode } from "~/admin/domain/SyncMode.js";
import { DisabledWithReason } from "../../MenuList/components/DisabledWithReason.js";
import { CopyTag } from "./CopyTag.js";
import { SourceChangesItem } from "./SourceChangesItem.js";

export interface CopyLineItemProps {
    presenter: ILanguageCopiesPresenter;
    line: CopyLineVm;
    onOpenMenu: (menuId: string) => void;
}

/** A copy's section: status, tags, progress, sync mode, Sync now, Open, errors, changes. */
export const CopyLineItem = observer(({ presenter, line, onOpenMenu }: CopyLineItemProps) => {
    const syncNow = (
        <Button
            variant={"ghost"}
            text={"Sync now"}
            disabled={line.syncNowDisabledReason !== null || line.busy}
            onClick={() => void presenter.syncNow(line.menuId)}
        />
    );

    return (
        <div>
            <Separator />
            <Text as={"div"}>{line.languageLabel}</Text>
            <div>
                <Tag content={line.status.text} variant={line.status.variant} />
                {line.tags.map(tag => (
                    <CopyTag key={tag.text} tag={tag} />
                ))}
            </div>
            {line.progress ? (
                <>
                    <ProgressBar value={line.progress.percent} />
                    <Text as={"div"}>{line.progress.text}</Text>
                </>
            ) : null}
            <Select
                label={"Sync mode"}
                value={line.syncMode}
                options={line.syncModeSelectOptions}
                onChange={value => void presenter.setSyncMode(line.menuId, value as SyncMode)}
                description={line.syncModeDescription ?? undefined}
                note={line.syncModeNote ?? undefined}
                disabled={line.syncModeDisabled || line.busy}
            />
            <div>
                {line.syncNowDisabledReason ? (
                    <DisabledWithReason reason={line.syncNowDisabledReason}>
                        {syncNow}
                    </DisabledWithReason>
                ) : (
                    syncNow
                )}
                <Button variant={"ghost"} text={"Open"} onClick={() => onOpenMenu(line.menuId)} />
            </div>
            {line.actionError ? (
                <Alert type={"danger"} variant={"subtle"}>
                    {line.actionError}
                </Alert>
            ) : null}
            {line.syncError ? (
                <Alert type={"danger"} variant={"subtle"}>
                    {line.syncError}
                </Alert>
            ) : null}
            <SourceChangesItem presenter={presenter} line={line} />
        </div>
    );
});
