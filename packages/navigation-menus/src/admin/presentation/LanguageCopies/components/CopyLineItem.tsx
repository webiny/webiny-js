import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { ProgressBar } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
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

/** A copy's section: status, tags, progress, sync mode, Sync now, Open, ⋯ (Detach), errors, changes. */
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

        return (
            <div className={"border-sm border-neutral-dimmed rounded-lg-plus p-md"}>
                <div className={"flex flex-col gap-sm-extra"}>
                    <div className={"flex items-center gap-sm"}>
                        <Text as={"div"} size={"md"} className={"font-semibold"}>
                            {line.languageLabel}
                        </Text>
                        <Tag content={line.status.text} variant={line.status.variant} />
                        {line.tags.map(tag => (
                            <CopyTag key={tag.text} tag={tag} />
                        ))}
                        <div className={"ml-auto flex items-center gap-sm"}>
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
