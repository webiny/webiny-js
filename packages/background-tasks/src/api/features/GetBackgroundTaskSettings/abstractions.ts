import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { IBackgroundTaskSettings } from "~/api/domain/BackgroundTaskSettings.js";
import type { BackgroundTaskModelNotFoundError } from "~/api/domain/errors.js";
import type { BackgroundTaskPersistenceError } from "~/api/domain/errors.js";

type IError = BackgroundTaskModelNotFoundError | BackgroundTaskPersistenceError;

export interface IGetBackgroundTaskSettingsRepository {
    execute(): Promise<Result<IBackgroundTaskSettings, IError>>;
}

export const GetBackgroundTaskSettingsRepository =
    createAbstraction<IGetBackgroundTaskSettingsRepository>(
        "BackgroundTasks/GetBackgroundTaskSettingsRepository"
    );

export namespace GetBackgroundTaskSettingsRepository {
    export type Interface = IGetBackgroundTaskSettingsRepository;
    export type Error = IError;
}
