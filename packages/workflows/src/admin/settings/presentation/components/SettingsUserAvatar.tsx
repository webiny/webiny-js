import React from "react";
import { Avatar } from "@webiny/admin-ui";
import type { SettingsUserVm } from "~/admin/settings/presentation/userNames/SettingsUserVm.js";
import { ReactComponent as PersonIcon } from "@webiny/icons/person.svg";
import { ReactComponent as PersonOffIcon } from "@webiny/icons/person_off.svg";

interface SettingsUserAvatarProps {
    row: SettingsUserVm;
}

export const SettingsUserAvatar = ({ row }: SettingsUserAvatarProps) => {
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
