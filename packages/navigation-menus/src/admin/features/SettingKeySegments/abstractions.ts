import { createAbstraction } from "@webiny/feature/admin";
import type { Result, DomainError } from "@webiny/feature/admin";
import type { SettingKeySegment } from "~/admin/domain/settings/SettingKeySegment.js";

export interface ISettingKeySegments {
    /** The settings key up to the `*` ("cms.models"). */
    prefix: string;
    label: string;
    /** What the screen says when the list fails; the error's own message without it. */
    loadErrorText?: string;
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
