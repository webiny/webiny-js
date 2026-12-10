import React from "react";
import { observer } from "mobx-react-lite";
import {
    Alert,
    Button,
    ProgressBar,
    Select,
    Separator,
    Tag,
    Text,
    Tooltip
} from "@webiny/admin-ui";
import type { CopyLineVm, ILanguageCopiesPresenter } from "../abstractions.js";
import type { SyncMode } from "~/admin/domain/SyncMode.js";
import { DisabledWithReason } from "../../MenuList/components/DisabledWithReason.js";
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
                {line.tags.map(tag => {
                    const element = <Tag content={tag.text} variant={tag.variant as never} />;
                    return tag.tooltip ? (
                        <Tooltip key={tag.text} content={tag.tooltip} trigger={element} />
                    ) : (
                        React.cloneElement(element, { key: tag.text })
                    );
                })}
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
                options={
                    line.syncModeOptions.some(option => option.value === line.syncMode)
                        ? line.syncModeOptions.map(option => ({
                              label: option.label,
                              value: option.value,
                              disabled: option.disabled
                          }))
                        : [{ label: line.syncMode, value: line.syncMode }]
                }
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
