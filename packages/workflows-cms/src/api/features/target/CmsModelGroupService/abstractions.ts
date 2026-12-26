import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { CmsGroup } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { GroupNotFoundError } from "@webiny/api-headless-cms/domain/contentModelGroup/errors.js";
import type { ListGroupsUseCase } from "@webiny/api-headless-cms/features/contentModelGroup/ListGroups/index.js";

export type CmsModelGroupError = GroupNotFoundError | ListGroupsUseCase.Error;

export interface ICmsModelGroupService {
    getGroup(model: CmsModel): Promise<Result<CmsGroup, CmsModelGroupError>>;
}

export const CmsModelGroupService =
    createAbstraction<ICmsModelGroupService>("CmsModelGroupService");

export namespace CmsModelGroupService {
    export type Interface = ICmsModelGroupService;
    export type Error = CmsModelGroupError;
    export type Return = Promise<Result<CmsGroup, CmsModelGroupError>>;
}
