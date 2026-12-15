import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import type { GetNavigationModelError } from "./GetNavigationModelRepository.js";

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
