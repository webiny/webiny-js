import React from "react";
import { Button } from "@webiny/admin-ui";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import type { SettingRowVm } from "~/admin/presentation/Settings/SettingRowVm.js";
import { SettingSourceChain } from "./SettingSourceChain.js";
import type { OpenSettingsLevel } from "~/admin/presentation/Settings/OpenSettingsLevel.js";

export interface InheritedSettingNoteProps {
    row: SettingRowVm;
    levelLabel(level: SettingsLevelValues): string;
    onOpenLevel: OpenSettingsLevel;
    onAction(): void;
}

/** The note under a setting row: the fallback text, the row's action and the source chain. */
export const InheritedSettingNote = ({
    row,
    levelLabel,
    onOpenLevel,
    onAction
}: InheritedSettingNoteProps) => (
    <span className={"flex flex-wrap items-center gap-xs"}>
        {row.fallbackText ? <span>{`${row.fallbackText} \u00b7`}</span> : null}
        {row.actionText ? (
            <Button
                variant={"ghost"}
                size={"sm"}
                text={row.actionText}
                disabled={row.readOnly}
                onClick={onAction}
            />
        ) : null}
        {row.showChain ? (
            <SettingSourceChain
                chain={row.chain}
                levelLabel={levelLabel}
                valueLabels={row.valueLabels}
                onOpenLevel={onOpenLevel}
            />
        ) : null}
    </span>
);
