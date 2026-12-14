import React from "react";
import { ReactComponent as SquareLogo } from "./wby-square.svg";
import { ReactComponent as HorizontalLogo } from "./wby-horizontal.svg";

export const defaultSquareLogo = <SquareLogo alt={"Webiny"} width={32} />;

export const defaultHorizontalLogo = <HorizontalLogo width={175} />;

/**
 * Whether the square logo is Webiny's own, the one every project gets until it sets a logo with
 * `AdminConfig.Logo`.
 */
export const isDefaultSquareLogo = (logo: React.ReactNode): boolean => {
    return React.isValidElement(logo) && logo.type === SquareLogo;
};
