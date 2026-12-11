import React from "react";
import { Button, Popover, Tag, Text } from "@webiny/admin-ui";
import { ReactComponent as CheckIcon } from "@webiny/icons/check.svg";
import { SettingValueText } from "~/admin/domain/settings/SettingValueText.js";
import type { SettingChainEntry } from "~/admin/domain/settings/SettingChainEntry.js";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";

const TRIGGER_TEXT = "Why this value?";
const NOT_SET = "Not set";
const USED = "Used";

export interface SettingSourceChainProps {
    chain: SettingChainEntry[];
    levelLabel(level: SettingsLevelValues): string;
}

/** The "Why this value?" popover: every level of the chain, "Used" on the winner. */
export const SettingSourceChain = ({ chain, levelLabel }: SettingSourceChainProps) => {
    const content = (
        <div className={"flex flex-col gap-sm"}>
            {chain.map(entry => {
                const label = levelLabel(entry.level);
                const value = entry.key === null ? NOT_SET : SettingValueText.from(entry.value);
                return (
                    <div key={entry.level.level} className={"flex items-center gap-sm"}>
                        <Text>{label.charAt(0).toUpperCase() + label.slice(1)}</Text>
                        <Text>{value.toString()}</Text>
                        {entry.used && (
                            <Tag content={USED} variant={"accent-light"} icon={<CheckIcon />} />
                        )}
                    </div>
                );
            })}
        </div>
    );
    return (
        <Popover
            content={content}
            trigger={<Button variant={"link"} size={"sm"} text={TRIGGER_TEXT} />}
        />
    );
};
