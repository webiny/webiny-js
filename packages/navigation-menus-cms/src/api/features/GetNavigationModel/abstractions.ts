import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import type { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import type { CmsNavigationModelNotFoundError } from "~/api/domain/errors.js";

type GetNavigationModelError = CmsNavigationModelNotFoundError | GetModelUseCase.Error;

export interface IGetNavigationModelRepository {
    /** Reads with the caller's permissions; a missing model fails with the bridge's not-found error. */
    execute(modelId: string): Promise<Result<CmsModel, GetNavigationModelError>>;
}

export const GetNavigationModelRepository = createAbstraction<IGetNavigationModelRepository>(
    "NavigationMenusCms/GetNavigationModelRepository"
);

export namespace GetNavigationModelRepository {
    export type Interface = IGetNavigationModelRepository;
}

export interface IGetNavigationModelUseCase {
    /** A model navigation menus can use, read with the caller's permissions. */
    execute(modelId: string): Promise<Result<CmsModel, GetNavigationModelError>>;
}

export const GetNavigationModelUseCase = createAbstraction<IGetNavigationModelUseCase>(
    "NavigationMenusCms/GetNavigationModelUseCase"
);

export namespace GetNavigationModelUseCase {
    export type Interface = IGetNavigationModelUseCase;
    export type Error = GetNavigationModelError;
}
