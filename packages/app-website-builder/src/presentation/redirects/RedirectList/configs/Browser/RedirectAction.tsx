import React from "react";
import { AcoConfig } from "@webiny/app-aco";
import { type RecordActionConfig } from "@webiny/app-aco";
import { useRedirect } from "~/presentation/redirects/RedirectList/index.js";

const { Record } = AcoConfig;

export type { RecordActionConfig };

type RedirectActionProps = React.ComponentProps<typeof AcoConfig.Record.Action>;

const BaseRedirectAction = (props: RedirectActionProps) => {
    return <Record.Action {...props} />;
};

export const RedirectAction = Object.assign(BaseRedirectAction, {
    OptionsMenuItem: Record.Action.OptionsMenuItem,
    OptionsMenuLink: Record.Action.OptionsMenuLink,
    useRedirect
});
