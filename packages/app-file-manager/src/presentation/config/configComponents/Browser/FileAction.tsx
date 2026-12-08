import React from "react";
import { AcoConfig } from "@webiny/app-aco";
import { type RecordActionConfig } from "@webiny/app-aco";

const { Record } = AcoConfig;

export type { RecordActionConfig as FileActionConfig };

type FileActionProps = React.ComponentProps<typeof AcoConfig.Record.Action>;

const BaseFileAction = (props: FileActionProps) => {
    return <Record.Action {...props} />;
};

export const FileAction = Object.assign(BaseFileAction, {
    OptionsMenuItem: Record.Action.OptionsMenuItem,
    OptionsMenuLink: Record.Action.OptionsMenuLink
});
