import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type { NavigationSettings } from "~/api/domain/NavigationSettings.js";
import type { NavigationSettingsValues } from "~/api/domain/settings.js";
import type { NavigationSettingsWarning } from "~/api/domain/settings.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";
import type { NavigationSettingsStaleError } from "~/api/domain/errors.js";

export interface UpdateNavigationSettingsInput {
    /** The hash the client loaded. */
    hash: string;
    /** Replaces the whole global map; `null` clears it. */
    global?: NavigationSettingsValues | null;
    /** Per language: replaces its map; `null` removes the language. */
    languages?: Record<string, NavigationSettingsValues | null>;
}

export interface UpdateNavigationSettingsResult {
    settings: NavigationSettings;
    /** Hash after the write; the loaded hash when nothing changed. */
    hash: string;
    warnings: NavigationSettingsWarning[];
}

type IUpdateNavigationSettingsError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationSettingsStaleError
    | NavigationMenuPersistenceError;

export interface IUpdateNavigationSettingsUseCase {
    execute(
        input: UpdateNavigationSettingsInput
    ): Promise<Result<UpdateNavigationSettingsResult, IUpdateNavigationSettingsError>>;
}

export const UpdateNavigationSettingsUseCase = createAbstraction<IUpdateNavigationSettingsUseCase>(
    "NavigationMenus/UpdateNavigationSettingsUseCase"
);

export namespace UpdateNavigationSettingsUseCase {
    export type Interface = IUpdateNavigationSettingsUseCase;
    export type Input = UpdateNavigationSettingsInput;
    export type Result = UpdateNavigationSettingsResult;
    export type Error = IUpdateNavigationSettingsError;
}

export interface IUpdateNavigationSettingsRepository {
    /** Writes the whole settings, creating the singleton entry when missing. */
    execute(
        settings: NavigationSettings
    ): Promise<Result<NavigationSettings, NavigationMenuPersistenceError>>;
}

export const UpdateNavigationSettingsRepository =
    createAbstraction<IUpdateNavigationSettingsRepository>(
        "NavigationMenus/UpdateNavigationSettingsRepository"
    );

export namespace UpdateNavigationSettingsRepository {
    export type Interface = IUpdateNavigationSettingsRepository;
}

export interface NavigationSettingsAfterUpdatePayload {
    settings: NavigationSettings;
    /** The settings before the write. */
    original: NavigationSettings;
}

/** Hook into the settings lifecycle after the navigation settings are updated. */
export const NavigationSettingsAfterUpdateEventHandler = createAbstraction<
    IEventHandler<DomainEvent<NavigationSettingsAfterUpdatePayload>>
>("NavigationMenus/NavigationSettingsAfterUpdateEventHandler");

export namespace NavigationSettingsAfterUpdateEventHandler {
    export type Interface = IEventHandler<DomainEvent<NavigationSettingsAfterUpdatePayload>>;
    export type Event = DomainEvent<NavigationSettingsAfterUpdatePayload>;
}
