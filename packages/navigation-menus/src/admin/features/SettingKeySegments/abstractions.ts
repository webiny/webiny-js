import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { SettingKeySegment } from "~/admin/domain/settings/SettingKeySegment.js";

export interface ISettingKeySegments {
    /** The settings key up to the `*` ("cms.models"). */
    prefix: string;
    label: string;
    /** What the screen says when the list fails; the error's own message without it. */
    loadErrorText?: string;
    /** A line in the Defaults item of the settings page, under its title; none without it. */
    defaultsNote?: string;
    list(): Promise<Result<SettingKeySegment[], DomainError>>;
}

export const SettingKeySegments = createAbstraction<ISettingKeySegments>(
    "NavigationMenus/SettingKeySegments"
);

export namespace SettingKeySegments {
    export type Interface = ISettingKeySegments;
    export type Error = DomainError;
    export type Return = Promise<Result<SettingKeySegment[], DomainError>>;
}
