import type { Container } from "@webiny/di";
import { HttpRouteDefinition } from "@webiny/api-kernel-core";
import { HttpRouteHandler } from "@webiny/api-kernel-core";
import { RequestContainer } from "@webiny/api-kernel-core";
import type { IHttpRequest } from "@webiny/api-kernel-core";
import type { IHttpResponse } from "@webiny/api-kernel-core";
import { BenchmarkAbstraction } from "@webiny/api";
import { invalidRequestBodyResponse } from "@webiny/api-graphql";
import { isJsonContentType } from "@webiny/api-graphql";
import { unsupportedMediaTypeResponse } from "@webiny/api-graphql";
import { CmsSchemaExecutor } from "~/graphql/CmsSchemaExecutor.js";
import type { ApiEndpoint } from "~/types/index.js";
import { HeadlessCmsEndpointConfig } from "~/HeadlessCmsEndpointConfig.js";
import { checkEndpointAccess } from "~/graphql/checkEndpointAccess.js";

const CMS_PATHS: Record<ApiEndpoint, string> = {
    manage: "/cms/manage",
    read: "/cms/read",
    preview: "/cms/preview"
};

/**
 * The HTTP route for a CMS GraphQL endpoint (manage/read/preview). It executes the CMS sub-schema
 * via CmsSchemaExecutor.
 */
export function createCmsRoute(type: ApiEndpoint) {
    class CmsGraphQLRoute implements HttpRouteHandler.Interface {
        // public (not private): this class is returned from an exported factory, so its members
        // must be declarable in the emitted .d.ts — private parameter-properties on an exported
        // anonymous class type are a TS4094 error.
        constructor(public container: Container) {}

        async handle(request: IHttpRequest): Promise<IHttpResponse> {
            if (!isJsonContentType(request)) {
                return unsupportedMediaTypeResponse();
            }

            /*
             * The request runs as this endpoint: the schema, reference fields and validation read
             * HeadlessCmsEndpointConfig. The feature registers a default for the whole request;
             * the last instance registered wins.
             */
            this.container.registerInstance(HeadlessCmsEndpointConfig, { type });

            try {
                await checkEndpointAccess(this.container, type);
            } catch (ex) {
                return {
                    statusCode: 401,
                    headers: { "Content-Type": "application/json" },
                    body: {
                        data: null,
                        error: {
                            message: ex.message || "Not authorized!",
                            code: ex.code || "SECURITY_NOT_AUTHORIZED",
                            data: ex.data || null,
                            stack: null
                        }
                    }
                };
            }

            let result: unknown;
            try {
                result = await this.container
                    .resolve(CmsSchemaExecutor)
                    .execute(type, request.body);
            } catch (ex) {
                const response = invalidRequestBodyResponse(ex);
                if (response) {
                    return response;
                }
                throw ex;
            }
            // Flush benchmark measurements (no-op unless benchmarking was enabled for the request).
            await this.container.resolve(BenchmarkAbstraction).output();
            return {
                statusCode: 200,
                headers: { "Content-Type": "application/json" },
                body: result
            };
        }
    }

    const implementation = HttpRouteHandler.createImplementation({
        implementation: CmsGraphQLRoute,
        dependencies: [RequestContainer]
    });

    class CmsRouteDefinition implements HttpRouteDefinition.Interface {
        readonly name = `cms-${type}`;
        readonly method = "POST";
        readonly path = CMS_PATHS[type];
        readonly handler = implementation;
    }

    return HttpRouteDefinition.createImplementation({
        implementation: CmsRouteDefinition,
        dependencies: []
    });
}
