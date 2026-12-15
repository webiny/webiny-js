import React from "react";
import { Avatar } from "@webiny/admin-ui";
import { FormComponentDescription } from "@webiny/admin-ui";
import { FormComponentNote } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { SettingsUserVm } from "~/admin/settings/presentation/userNames/SettingsUserVm.js";
import { ReactComponent as PersonIcon } from "@webiny/icons/person.svg";
import { ReactComponent as PersonOffIcon } from "@webiny/icons/person_off.svg";

export interface SettingsMutedTextProps {
    muted: boolean;
    text: string;
}

export interface SettingsUserCellProps {
    row: SettingsUserVm;
}

export const SettingsMutedText = ({ muted, text }: SettingsMutedTextProps) => {
    if (muted) {
        return (
            <FormComponentDescription className="mb-0" data-muted="" text={<Text>{text}</Text>} />
        );
    }

    return <Text>{text}</Text>;
};

const SettingsUserAvatar = ({ row }: SettingsUserCellProps) => {
    if (row.muted) {
        return (
            <Avatar
                aria-hidden={true}
                variant="subtle"
                fallback={
                    <Avatar.Fallback>
                        <PersonOffIcon data-icon="person_off" />
                    </Avatar.Fallback>
                }
            />
        );
    }

    if (row.initials === null) {
        return (
            <Avatar
                aria-hidden={true}
                variant="subtle"
                fallback={
                    <Avatar.Fallback>
                        <PersonIcon data-icon="person" />
                    </Avatar.Fallback>
                }
            />
        );
    }

    return (
        <Avatar
            aria-hidden={true}
            variant="subtle"
            fallback={<Avatar.Fallback>{row.initials}</Avatar.Fallback>}
        />
    );
};

export const SettingsUserCell = ({ row }: SettingsUserCellProps) => {
    let subLine: React.ReactNode = null;
    if (row.subLine !== null) {
        subLine = <FormComponentNote className="mt-0" text={row.subLine} />;
    }

    return (
        <div data-user-id={row.userId} className="flex items-center gap-sm">
            <SettingsUserAvatar row={row} />
            <div className="flex flex-col min-w-0">
                <SettingsMutedText muted={row.muted} text={row.label} />
                {subLine}
            </div>
        </div>
    );
};
