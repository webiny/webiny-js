import React from "react";
import { createVoidComponent } from "@webiny/app";
import { makeDecoratable } from "@webiny/app";

export const Logo = makeDecoratable("Logo", () => {
    return <LogoRenderer />;
});

export const LogoRenderer = makeDecoratable("LogoRenderer", createVoidComponent());
