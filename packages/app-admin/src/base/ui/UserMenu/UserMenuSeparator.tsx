import React from "react";
import { createVoidComponent } from "@webiny/react-composition";
import { makeDecoratable } from "@webiny/react-composition";
import type { DropdownMenuSeparatorProps } from "@webiny/admin-ui/DropdownMenu/components/DropdownMenuSeparator.js";

type UserMenuSeparatorRendererProps = DropdownMenuSeparatorProps;

const UserMenuSeparatorRenderer = makeDecoratable(
    "UserMenuSeparatorRenderer",
    createVoidComponent<UserMenuSeparatorRendererProps>()
);

const UserMenuSeparator = makeDecoratable(
    "UserMenuSeparator",
    (props: UserMenuSeparatorRendererProps) => {
        return <UserMenuSeparatorRenderer {...props} />;
    }
);

export { UserMenuSeparator, UserMenuSeparatorRenderer, type UserMenuSeparatorRendererProps };
