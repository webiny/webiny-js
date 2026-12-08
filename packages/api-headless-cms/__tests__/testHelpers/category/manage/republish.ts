import type { TestCmsModel } from "~tests/types.js";
import { categoryFields } from "~tests/testHelpers/category/manage/fields.js";
import { ERROR_FIELDS } from "~tests/testHelpers/fields/index.js";
import { type IGraphQLErrorResponse } from "~tests/testHelpers/fields/index.js";
import type { ICategoryResponseValues } from "~tests/testHelpers/category/manage/types.js";
import type { IManageQueryBaseResponse } from "~tests/testHelpers/types.js";

export interface IRepublishCategoryMutationVariables {
    revision: string;
}

export interface IRepublishCategoryMutationResponse {
    republishCategory: {
        data: IManageQueryBaseResponse<ICategoryResponseValues> | null;
        error: IGraphQLErrorResponse | null;
    };
}

export const republishCategoryMutation = (model: Pick<TestCmsModel, "singularApiName">) => {
    return /* GraphQL */ `
        mutation RepublishCategory($revision: ID!) {
            republishCategory: republish${model.singularApiName}(revision: $revision) {
                data ${categoryFields}
                error ${ERROR_FIELDS}
            }
        }
    `;
};
