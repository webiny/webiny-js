import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { ProgressBar } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { Tooltip } from "@webiny/admin-ui";
import type { CopyLineVm } from "~/admin/presentation/LanguageCopies/abstractions.js";
import type { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/abstractions.js";
import type { SyncMode } from "~/admin/domain/SyncMode.js";
import { DisabledWithReason } from "~/admin/presentation/components/DisabledWithReason.js";
import { CopyLineActionsMenu } from "./CopyLineActionsMenu.js";
import { CopySyncError } from "./CopySyncError.js";
import { CopyTag } from "./CopyTag.js";
import { SourceChangesItem } from "./SourceChangesItem.js";

export interface CopyLineItemProps {
    presenter: LanguageCopiesPresenter.Interface;
    line: CopyLineVm;
    onOpenMenu: (menuId: string) => void;
}

/** A copy's section: name, Sync now, Open, ⋯ (Detach); tags, progress, sync mode, changes, errors. */
export const CopyLineItem = createReactiveComponent(
    ({ presenter, line, onOpenMenu }: CopyLineItemProps) => {
        const syncNow = (
            <Button
                variant={"secondary"}
                size={"sm"}
                text={line.syncNowText}
                disabled={line.syncNowDisabledReason !== null || line.busy}
                onClick={() => void presenter.syncNow(line.menuId)}
            />
        );

        const name = (
            <Text as={"div"} size={"md"} className={"font-semibold truncate"}>
                {line.languageLabel}
            </Text>
        );

        return (
            <div className={"border-sm border-neutral-dimmed rounded-lg-plus p-md"}>
                <div className={"flex flex-col gap-sm-extra"}>
                    <div className={"flex flex-col gap-sm"}>
                        <div className={"flex items-center gap-sm"}>
                            {/* The grid lets the tooltip's inline-block wrapper shrink. */}
                            <div className={"grid grid-cols-1 min-w-0"}>
                                <Tooltip content={line.languageLabel} trigger={name} />
                            </div>
                            <div className={"ml-auto shrink-0 flex items-center gap-sm"}>
                                {line.syncNowDisabledReason ? (
                                    <DisabledWithReason reason={line.syncNowDisabledReason}>
                                        {syncNow}
                                    </DisabledWithReason>
                                ) : (
                                    syncNow
                                )}
                                <Button
                                    variant={"tertiary"}
                                    size={"sm"}
                                    text={"Open"}
                                    onClick={() => onOpenMenu(line.menuId)}
                                />
                                <CopyLineActionsMenu presenter={presenter} line={line} />
                            </div>
                        </div>
                        <div className={"flex flex-wrap gap-xs-plus"}>
                            <Tag content={line.status.text} variant={line.status.variant} />
                            {line.tags.map(tag => (
                                <CopyTag key={tag.text} tag={tag} />
                            ))}
                        </div>
                    </div>
                    {line.progress ? (
                        <div className={"flex flex-col gap-xs"}>
                            <ProgressBar value={line.progress.percent} />
                            <Text as={"div"}>{line.progress.text}</Text>
                        </div>
                    ) : null}
                    <Select
                        label={"Sync mode"}
                        value={line.syncMode}
                        options={line.syncModeSelectOptions}
                        onChange={value =>
                            void presenter.setSyncMode(line.menuId, value as SyncMode)
                        }
                        description={line.syncModeDescription ?? undefined}
                        note={line.syncModeNote ?? undefined}
                        disabled={line.syncModeDisabled || line.busy}
                    />
                    <SourceChangesItem presenter={presenter} line={line} />
                    {line.actionError ? (
                        <Alert type={"danger"} variant={"subtle"}>
                            {line.actionError}
                        </Alert>
                    ) : null}
                    <CopySyncError presenter={presenter} line={line} />
                </div>
            </div>
        );
    }
);
