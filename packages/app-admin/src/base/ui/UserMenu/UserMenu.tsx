import React from "react";
import { createVoidComponent } from "@webiny/app";
import { makeDecoratable } from "@webiny/app";

export const UserMenu = makeDecoratable("UserMenu", () => {
    return <UserMenuRenderer />;
});

export const UserMenuRenderer = makeDecoratable("UserMenuRenderer", createVoidComponent());
