import type { TestCmsModel } from "~tests/types.js";
import { categoryFields } from "~tests/testHelpers/category/manage/fields.js";
import { ERROR_FIELDS } from "~tests/testHelpers/fields/index.js";
import { type IGraphQLErrorResponse } from "~tests/testHelpers/fields/index.js";
import type { ICategoryInput } from "~tests/testHelpers/category/manage/types.js";
import type { ICategoryResponseValues } from "~tests/testHelpers/category/manage/types.js";
import type { IManageQueryBaseResponse } from "~tests/testHelpers/types.js";

export interface ICreateCategoryFromMutationVariables {
    revision: string;
    data?: Partial<ICategoryInput>;
}

export interface ICreateCategoryFromMutationResponse {
    createCategoryFrom: {
        data: IManageQueryBaseResponse<ICategoryResponseValues> | null;
        error: IGraphQLErrorResponse | null;
    };
}

export const createCategoryFromMutation = (model: Pick<TestCmsModel, "singularApiName">) => {
    return /* GraphQL */ `
        mutation CreateCategoryFrom($revision: ID!, $data: ${model.singularApiName}Input) {
            createCategoryFrom: create${model.singularApiName}From(revision: $revision, data: $data) {
                data ${categoryFields}
                error ${ERROR_FIELDS}
            }
        }
    `;
};
