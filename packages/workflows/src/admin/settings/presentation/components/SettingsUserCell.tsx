import React from "react";
import { FormComponentNote } from "@webiny/admin-ui";
import type { SettingsUserVm } from "~/admin/settings/presentation/userNames/SettingsUserVm.js";
import { SettingsUserAvatar } from "~/admin/settings/presentation/components/SettingsUserAvatar.js";
import { SettingsMutedText } from "~/admin/settings/presentation/components/SettingsMutedText.js";

export interface SettingsUserCellProps {
    row: SettingsUserVm;
}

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
