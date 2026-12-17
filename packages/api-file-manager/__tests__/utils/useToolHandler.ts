import { Result } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import { HttpRouteDefinition } from "@webiny/api-kernel-core";
import { HttpRouteHandler } from "@webiny/api-kernel-core";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolHandlerResolver } from "@webiny/api-core/features/ai/index.js";
import useGqlHandler from "~tests/utils/useGqlHandler";
import type { HandlerParams } from "~tests/utils/useGqlHandler";
import { FileContentsStorage } from "~/features/file/FileContentsStorage/index.js";
import type { FolderPrefix } from "~/domain/file/FolderPrefix.js";
import { FileAlreadyExistsError } from "~/domain/file/errors.js";

export interface StoredObject {
    contents: Buffer;
    // `null` like standalone's object storage, which keeps no content type.
    contentType: string | null;
}

/**
 * File Manager's storage in memory: what an S3 bucket or the standalone disk is in production.
 * Keyed like S3, `tenants/<tenant>/files/<key>`, so a test can put bytes where a client's direct
 * upload would.
 */
export const createMemoryStorage = () => {
    const objects = new Map<string, StoredObject>();

    const objectKey = (tenant: string, key: string) => `tenants/${tenant}/files/${key}`;

    const register = (container: Container) => {
        class MemoryFileContentsStorage implements FileContentsStorage.Interface {
            constructor(private tenantContext: TenantContext.Interface) {}

            async put(input: FileContentsStorage.PutInput) {
                const key = objectKey(this.tenantContext.getTenant().id, input.key);
                if (objects.has(key)) {
                    return Result.fail(new FileAlreadyExistsError({ key: input.key }));
                }
                objects.set(key, {
                    contents: Buffer.from(input.contents),
                    contentType: input.contentType
                });
                return Result.ok();
            }

            async delete(key: string) {
                objects.delete(objectKey(this.tenantContext.getTenant().id, key));
                return Result.ok();
            }

            async deletePrefix(prefix: FolderPrefix) {
                const tenantId = this.tenantContext.getTenant().id;
                const objectPrefix = objectKey(tenantId, prefix.toString());
                for (const key of objects.keys()) {
                    if (key.startsWith(objectPrefix)) {
                        objects.delete(key);
                    }
                }
                return Result.ok();
            }

            async read(key: string) {
                const object = objects.get(objectKey(this.tenantContext.getTenant().id, key));
                return Result.ok(object ? Buffer.from(object.contents) : null);
            }

            async stat(key: string) {
                const object = objects.get(objectKey(this.tenantContext.getTenant().id, key));
                if (!object) {
                    return Result.ok(null);
                }
                return Result.ok({
                    size: object.contents.length,
                    contentType: object.contentType
                });
            }
        }

        container.register(
            FileContentsStorage.createImplementation({
                implementation: MemoryFileContentsStorage,
                dependencies: [TenantContext]
            })
        );
    };

    return { objects, objectKey, register };
};

// The tools, called the way the assistant and MCP call them: by name, with JSON arguments.
const registerToolRoute = (container: Container) => {
    class CallToolRoute implements HttpRouteHandler.Interface {
        constructor(
            private tools: AiSdkToolDefinition.Interface[],
            private resolver: AiSdkToolHandlerResolver.Interface
        ) {}

        async handle(request: HttpRouteHandler.Request, response: HttpRouteHandler.Response) {
            const { name, input } = request.body as { name: string; input: unknown };
            const tool = this.tools.find(candidate => candidate.name === name);
            if (!tool) {
                return response.json({ error: `No tool "${name}".` });
            }
            try {
                const handler = this.resolver.resolve(tool.handler);
                const data = await handler.execute(input);
                return response.json({ data });
            } catch (error) {
                return response.json({ error: (error as Error).message });
            }
        }
    }

    class CallToolRouteDefinition implements HttpRouteDefinition.Interface {
        readonly name = "test-call-tool";
        readonly method = "POST";
        readonly path = "/test/call-tool";
        readonly handler = HttpRouteHandler.createImplementation({
            implementation: CallToolRoute,
            dependencies: [[AiSdkToolDefinition, { multiple: true }], AiSdkToolHandlerResolver]
        });
    }

    container.register(
        HttpRouteDefinition.createImplementation({
            implementation: CallToolRouteDefinition,
            dependencies: []
        })
    );
};

export interface ToolHandlerParams extends HandlerParams {
    storage?: ReturnType<typeof createMemoryStorage>;
}

/** The File Manager API with its storage in memory, plus `callTool(name, input)`. */
export const useToolHandler = (params: ToolHandlerParams = {}) => {
    const { storage = createMemoryStorage(), ...rest } = params;
    const plugins = [storage.register, registerToolRoute, ...(rest.plugins || [])];
    const gql = useGqlHandler({ ...rest, plugins });

    const callTool = async (name: string, input: Record<string, unknown>) => {
        const response = await gql.handler({
            method: "POST",
            path: "/test/call-tool",
            headers: { "x-tenant": "root", "content-type": "application/json" },
            body: { name, input }
        });
        const parsed =
            typeof response.body === "string" ? JSON.parse(response.body) : response.body;
        return parsed as { data?: any; error?: string };
    };

    return { ...gql, storage, callTool };
};
