import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { SettingKeySegment } from "~/admin/domain/settings/SettingKeySegment.js";

export interface ISettingKeySegments {
    prefix: string;
    label: string;
    loadErrorText?: string;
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
