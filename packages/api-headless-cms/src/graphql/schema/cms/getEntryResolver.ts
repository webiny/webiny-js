import type { CmsContext } from "~/types/index.js";
import type { ApiEndpoint } from "~/types/index.js";
import type { ExecutionResult } from "graphql";
import { getModel } from "./helpers.js";
import { getErrorMessage } from "./helpers.js";
import { buildFieldsSelection } from "./helpers.js";
import { expandFieldWildcards } from "./helpers.js";
import { CmsSchemaExecutor } from "~/graphql/CmsSchemaExecutor.js";

export interface GetEntryArgs {
    modelId: string;
    where: Record<string, unknown>;
    fields: string[];
    preview?: boolean;
}

export const createGetEntryResolver = () => {
    return async ({ args, context }: { args: GetEntryArgs; context: CmsContext }) => {
        const { modelId, where, fields, preview = false } = args;

        try {
            const model = await getModel(context, modelId);

            // Determine which API to use based on the preview flag.
            // preview=true -> preview API, preview=false -> read API
            const apiType: ApiEndpoint = preview ? "preview" : "read";

            const expandedFields = expandFieldWildcards(fields, model, context);
            const fieldsSelection = buildFieldsSelection(expandedFields);

            const query = /* GraphQL */ `
                query Get${model.singularApiName}($where: ${model.singularApiName}GetWhereInput!) {
                    get${model.singularApiName}(where: $where) {
                        data {
                            ${fieldsSelection}
                        }
                        error {
                            message
                            code
                            data
                        }
                    }
                }
            `;

            const result = (await context.container
                .resolve(CmsSchemaExecutor)
                .execute(apiType, { query, variables: { where } })) as ExecutionResult;

            if (result.errors && result.errors.length > 0) {
                return {
                    data: null,
                    error: {
                        message: result.errors.map(e => e.message).join("; "),
                        code: "GET_ENTRY_ERROR"
                    }
                };
            }

            const operationName = `get${model.singularApiName}`;
            return result.data?.[operationName] || { data: null, error: null };
        } catch (error) {
            return {
                data: null,
                error: {
                    message: getErrorMessage(error, "Failed to get entry"),
                    code: "GET_ENTRY_ERROR"
                }
            };
        }
    };
};
