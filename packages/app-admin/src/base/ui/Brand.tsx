import React from "react";
import { createVoidComponent } from "@webiny/app";
import { makeDecoratable } from "@webiny/app";

export const Brand = makeDecoratable("Brand", () => {
    return <BrandRenderer />;
});

export const BrandRenderer = makeDecoratable("BrandRenderer", createVoidComponent());
