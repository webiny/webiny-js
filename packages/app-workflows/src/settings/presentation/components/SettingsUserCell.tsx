import React from "react";
import { Avatar } from "@webiny/admin-ui";
import { FormComponentDescription } from "@webiny/admin-ui";
import { FormComponentNote } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ReactComponent as PersonIcon } from "@webiny/icons/person.svg";
import { ReactComponent as PersonOffIcon } from "@webiny/icons/person_off.svg";

// What the user cell of a Settings > Workflows table row needs of its row view model.
export interface SettingsUserVm {
    userId: string;
    // The display name, `Deleted user` or the raw id.
    label: string;
    // A deleted user.
    muted: boolean;
    // The avatar initials of a found user; null for a deleted or not yet known user (icon avatar).
    initials: string | null;
    // `This user no longer exists` for a deleted user, else the team names, else null.
    subLine: string | null;
}

export interface SettingsMutedTextProps {
    muted: boolean;
    text: string;
}

export interface SettingsUserCellProps {
    row: SettingsUserVm;
}

// A muted value (a deleted user, a missing reason) is a description; the rest is plain text.
export const SettingsMutedText = ({ muted, text }: SettingsMutedTextProps) => {
    if (muted) {
        return (
            <FormComponentDescription className="mb-0" data-muted="" text={<Text>{text}</Text>} />
        );
    }

    return <Text>{text}</Text>;
};

/*
 * The user's avatar: the initials of a found user; a deleted user is marked with the person_off
 * icon (QBZ-91); a user whose name is not known yet shows the plain person icon.
 */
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

/*
 * The user cell: the avatar, then the label and the sub line (the teams, or "This user no longer
 * exists" for a deleted user). An unresolved user shows the raw id as its label. The cell carries
 * the row's user id, which a row click can read.
 */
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
