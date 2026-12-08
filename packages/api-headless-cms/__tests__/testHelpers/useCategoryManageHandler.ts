import type { GraphQLHandlerParams } from "./useGraphQLHandler.js";
import { useGraphQLHandler } from "./useGraphQLHandler.js";
import { getCmsModel } from "~tests/contentAPI/mocks/contentModels.js";
import { createCategoryFromMutation } from "./category/manage/index.js";
import { createCategoryMutation } from "./category/manage/index.js";
import { deleteCategoriesMutation } from "./category/manage/index.js";
import { deleteCategoryMutation } from "./category/manage/index.js";
import { duplicateCategoryMutation } from "./category/manage/index.js";
import { getCategoriesByIdsQuery } from "./category/manage/index.js";
import { getCategoryQuery } from "./category/manage/index.js";
import { type ICreateCategoryFromMutationResponse } from "./category/manage/index.js";
import { ICreateCategoryFromMutationVariables } from "./category/manage/index.js";
import { type ICreateCategoryMutationResponse } from "./category/manage/index.js";
import { type ICreateCategoryMutationVariables } from "./category/manage/index.js";
import { type IDeleteCategoriesMutationResponse } from "./category/manage/index.js";
import { type IDeleteCategoriesMutationVariables } from "./category/manage/index.js";
import { type IDeleteCategoryMutationResponse } from "./category/manage/index.js";
import { type IDeleteCategoryMutationVariables } from "./category/manage/index.js";
import { type IDuplicateCategoryMutationResponse } from "./category/manage/index.js";
import { type IDuplicateCategoryMutationVariables } from "./category/manage/index.js";
import { type IGetCategoriesByIdsQueryResponse } from "./category/manage/index.js";
import { IGetCategoriesByIdsQueryVariables } from "./category/manage/index.js";
import { type IGetCategoryQueryResponse } from "./category/manage/index.js";
import { type IGetCategoryQueryVariables } from "./category/manage/index.js";
import { type IListCategoriesQueryResponse } from "./category/manage/index.js";
import { type IListCategoriesQueryVariables } from "./category/manage/index.js";
import { type IListDeletedCategoriesQueryResponse } from "./category/manage/index.js";
import { type IListDeletedCategoriesQueryVariables } from "./category/manage/index.js";
import { IMoveCategoryMutationResponse } from "./category/manage/index.js";
import { IMoveCategoryMutationVariables } from "./category/manage/index.js";
import { type IPublishCategoryMutationResponse } from "./category/manage/index.js";
import { type IPublishCategoryMutationVariables } from "./category/manage/index.js";
import { type IRepublishCategoryMutationResponse } from "./category/manage/index.js";
import { type IRepublishCategoryMutationVariables } from "./category/manage/index.js";
import { type IRestoreCategoryMutationResponse } from "./category/manage/index.js";
import { type IRestoreCategoryMutationVariables } from "./category/manage/index.js";
import { type IUnpublishCategoryMutationResponse } from "./category/manage/index.js";
import { type IUnpublishCategoryMutationVariables } from "./category/manage/index.js";
import { IUpdateCategoryMutationResponse } from "./category/manage/index.js";
import { type IUpdateCategoryMutationVariables } from "./category/manage/index.js";
import { listCategoriesQuery } from "./category/manage/index.js";
import { listDeletedCategoriesQuery } from "./category/manage/index.js";
import { moveCategoryMutation } from "./category/manage/index.js";
import { publishCategoryMutation } from "./category/manage/index.js";
import { republishCategoryMutation } from "./category/manage/index.js";
import { restoreCategoryFromBinMutation } from "./category/manage/index.js";
import { unpublishCategoryMutation } from "./category/manage/index.js";
import { updateCategoryMutation } from "./category/manage/index.js";
import type { IMutationParams } from "./types.js";
import type { IQueryParams } from "./types.js";

export const useCategoryManageHandler = (params: GraphQLHandlerParams) => {
    const contentHandler = useGraphQLHandler(params);

    const model = getCmsModel("category");

    return {
        ...contentHandler,
        async getCategory(params: IQueryParams<IGetCategoryQueryVariables>) {
            return await contentHandler.invoke<IGetCategoryQueryResponse>({
                body: {
                    query: getCategoryQuery(model),
                    variables: params.variables
                },
                headers: params.headers
            });
        },
        async getCategoriesByIds(params: IQueryParams<IGetCategoriesByIdsQueryVariables>) {
            return await contentHandler.invoke<IGetCategoriesByIdsQueryResponse>({
                body: {
                    query: getCategoriesByIdsQuery(model),
                    variables: params.variables
                },
                headers: params.headers
            });
        },
        async listCategories(params?: IQueryParams<IListCategoriesQueryVariables>) {
            return await contentHandler.invoke<IListCategoriesQueryResponse>({
                body: {
                    query: listCategoriesQuery(model),
                    variables: params?.variables
                },
                headers: params?.headers
            });
        },
        async listDeletedCategories(params?: IQueryParams<IListDeletedCategoriesQueryVariables>) {
            return await contentHandler.invoke<IListDeletedCategoriesQueryResponse>({
                body: {
                    query: listDeletedCategoriesQuery(model),
                    variables: params?.variables
                },
                headers: params?.headers
            });
        },
        async createCategory(params: IMutationParams<ICreateCategoryMutationVariables>) {
            const query = createCategoryMutation(model);
            return await contentHandler.invoke<ICreateCategoryMutationResponse>({
                body: {
                    query,
                    variables: params.variables
                },
                headers: params.headers
            });
        },
        async createCategoryFrom(params: IMutationParams<ICreateCategoryFromMutationVariables>) {
            return await contentHandler.invoke<ICreateCategoryFromMutationResponse>({
                body: {
                    query: createCategoryFromMutation(model),
                    variables: params.variables
                },
                headers: params.headers
            });
        },
        async duplicateCategory(params: IMutationParams<IDuplicateCategoryMutationVariables>) {
            return await contentHandler.invoke<IDuplicateCategoryMutationResponse>({
                body: {
                    query: duplicateCategoryMutation(model),
                    variables: params.variables
                },
                headers: params.headers
            });
        },
        async updateCategory(params: IMutationParams<IUpdateCategoryMutationVariables>) {
            return await contentHandler.invoke<IUpdateCategoryMutationResponse>({
                body: {
                    query: updateCategoryMutation(model),
                    variables: params.variables
                },
                headers: params.headers
            });
        },
        async moveCategory(params: IMutationParams<IMoveCategoryMutationVariables>) {
            return await contentHandler.invoke<IMoveCategoryMutationResponse>({
                body: {
                    query: moveCategoryMutation(model),
                    variables: params.variables
                },
                headers: params.headers
            });
        },
        async deleteCategory(params: IMutationParams<IDeleteCategoryMutationVariables>) {
            return await contentHandler.invoke<IDeleteCategoryMutationResponse>({
                body: {
                    query: deleteCategoryMutation(model),
                    variables: params.variables
                },
                headers: params.headers
            });
        },
        async restoreCategoryFromBin(params: IMutationParams<IRestoreCategoryMutationVariables>) {
            return await contentHandler.invoke<IRestoreCategoryMutationResponse>({
                body: {
                    query: restoreCategoryFromBinMutation(model),
                    variables: params.variables
                },
                headers: params.headers
            });
        },
        async deleteCategories(params: IMutationParams<IDeleteCategoriesMutationVariables>) {
            return await contentHandler.invoke<IDeleteCategoriesMutationResponse>({
                body: {
                    query: deleteCategoriesMutation(model),
                    variables: params.variables
                },
                headers: params.headers
            });
        },
        async publishCategory(params: IMutationParams<IPublishCategoryMutationVariables>) {
            return await contentHandler.invoke<IPublishCategoryMutationResponse>({
                body: {
                    query: publishCategoryMutation(model),
                    variables: params.variables
                },
                headers: params.headers
            });
        },
        async republishCategory(params: IMutationParams<IRepublishCategoryMutationVariables>) {
            return await contentHandler.invoke<IRepublishCategoryMutationResponse>({
                body: {
                    query: republishCategoryMutation(model),
                    variables: params.variables
                },
                headers: params.headers
            });
        },
        async unpublishCategory(params: IMutationParams<IUnpublishCategoryMutationVariables>) {
            return await contentHandler.invoke<IUnpublishCategoryMutationResponse>({
                body: {
                    query: unpublishCategoryMutation(model),
                    variables: params.variables
                },
                headers: params.headers
            });
        }
    };
};
