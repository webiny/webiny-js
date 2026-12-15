import React from "react";
import { Button } from "@webiny/admin-ui";
import { Popover } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ReactComponent as CheckIcon } from "@webiny/icons/check.svg";
import { SettingValueText } from "~/admin/domain/settings/SettingValueText.js";
import { SettingsScopeId } from "~/admin/domain/settings/SettingsScopeId.js";
import type { SettingChainEntry } from "~/admin/domain/settings/SettingChainEntry.js";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import type { OpenSettingsLevel } from "~/admin/presentation/Settings/OpenSettingsLevel.js";
import { OpenSettingsLevelText } from "~/admin/presentation/Settings/OpenSettingsLevelText.js";

const TRIGGER_TEXT = "Why this value?";
const NOT_SET = "Not set";
const USED = "Used";

export interface SettingSourceChainProps {
    chain: SettingChainEntry[];
    levelLabel(level: SettingsLevelValues): string;
    /** The row's value to label map; null prints the values as they are. */
    valueLabels: Record<string, string> | null;
    /** Opens the settings of a site-wide or language scope id; null shows no link. */
    onOpenLevel: OpenSettingsLevel;
}

/** The "Why this value?" popover: every level of the chain, "Used" on the winner. */
export const SettingSourceChain = ({
    chain,
    levelLabel,
    valueLabels,
    onOpenLevel
}: SettingSourceChainProps) => {
    const winner = chain.find(entry => entry.used);
    const winnerScopeId = winner ? SettingsScopeId.fromLevel(winner.level) : null;
    let openLink: React.ReactNode = null;
    if (winner && winnerScopeId !== null && onOpenLevel) {
        const winnerLabel = levelLabel(winner.level);
        const text = OpenSettingsLevelText.from(winner.level, winnerLabel).text;
        openLink = (
            <Button
                variant={"link"}
                size={"sm"}
                text={text}
                onClick={() => onOpenLevel(winnerScopeId)}
            />
        );
    }
    const content = (
        <div className={"flex flex-col gap-sm"}>
            {chain.map(entry => {
                const label = levelLabel(entry.level);
                let value = NOT_SET;
                if (entry.key !== null) {
                    value = SettingValueText.from(entry.value, valueLabels).toString();
                }
                let usedTag: React.ReactNode = null;
                if (entry.used) {
                    usedTag = <Tag content={USED} variant={"accent-light"} icon={<CheckIcon />} />;
                }
                return (
                    <div key={entry.level.level} className={"flex items-center gap-sm"}>
                        <Text>{label.charAt(0).toUpperCase() + label.slice(1)}</Text>
                        <Text>{value}</Text>
                        {usedTag}
                    </div>
                );
            })}
            {openLink}
        </div>
    );
    return (
        <Popover
            content={content}
            trigger={<Button variant={"link"} size={"sm"} text={TRIGGER_TEXT} />}
        />
    );
};
