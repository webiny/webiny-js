import { Result } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskResultStatus } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import type { HandlerParams } from "~tests/utils/useGqlHandler";
import { useToolHandler } from "~tests/utils/useToolHandler";
import { FileImport } from "~/domain/fileImport/FileImport.js";
import { FileImportNotFoundError } from "~/domain/fileImport/errors.js";
import type { FileImportTaskDto } from "~/domain/fileImport/types.js";
import type { ImportFileFromUrlTaskInput } from "~/domain/fileImport/types.js";
import { HostResolver } from "~/features/fileImport/download/abstractions.js";
import { HttpsTransport } from "~/features/fileImport/download/abstractions.js";
import { FileImportRepository } from "~/features/fileImport/repository/abstractions.js";

// The network

export interface FakeResponse {
    status?: number;
    location?: string;
    contentType?: string | null;
    contentLength?: number | null;
    chunks?: Buffer[];
    // Never answers: only the download's timeout ends it.
    hang?: boolean;
}

/**
 * A fake internet: what each host resolves to, and what each URL answers. Records every
 * connection, so a test can see that a refused address was never connected to.
 */
export const createNetwork = () => {
    const hosts = new Map<string, string[]>();
    const responses = new Map<string, FakeResponse>();
    const connections: { url: string; address: string }[] = [];

    const resolver: HostResolver.Interface = {
        async resolve(hostname) {
            const addresses = hosts.get(hostname);
            if (!addresses) {
                throw new Error(`getaddrinfo ENOTFOUND ${hostname}`);
            }
            return addresses.map(address => {
                const family: 4 | 6 = address.includes(":") ? 6 : 4;
                return { address, family };
            });
        }
    };

    const transport: HttpsTransport.Interface = {
        get(request) {
            connections.push({ url: request.url, address: request.address });
            const response = responses.get(request.url);
            if (!response) {
                return Promise.reject(new Error(`connect ECONNREFUSED ${request.address}:443`));
            }
            if (response.hang) {
                return new Promise((_resolve, reject) => {
                    request.signal.addEventListener("abort", () => reject(new Error("aborted")));
                });
            }
            const chunks = response.chunks ?? [];
            const body = (async function* () {
                for (const chunk of chunks) {
                    yield chunk;
                }
            })();
            let contentLength: number | null = null;
            if (response.contentLength !== undefined) {
                contentLength = response.contentLength;
            } else {
                contentLength = chunks.reduce((total, chunk) => total + chunk.length, 0);
            }
            return Promise.resolve({
                statusCode: response.status ?? 200,
                location: response.location ?? null,
                contentType: response.contentType === undefined ? null : response.contentType,
                contentLength,
                body,
                discard: () => undefined
            });
        }
    };

    const register = (container: Container) => {
        container.registerInstance(HostResolver, resolver);
        container.registerInstance(HttpsTransport, transport);
    };

    return { hosts, responses, connections, resolver, transport, register };
};

// The background tasks an import runs as

export interface ImportStore {
    tasks: Map<string, FileImportTaskDto>;
    // When false, a started import stays pending, as if the task hadn't run yet.
    runTasks: boolean;
}

export const createImportStore = (): ImportStore => {
    return { tasks: new Map(), runTasks: true };
};

/*
 * What the background tasks package does for an import, in memory: the task is stored as created
 * by the identity starting it, and (unless the store says otherwise) runs right away, inline and
 * with authorization off, with its outcome stored the way the task runner stores it.
 */
class MemoryFileImportRepository implements FileImportRepository.Interface {
    private static nextId = 1;

    constructor(
        private container: Container,
        private store: ImportStore
    ) {}

    async start(input: ImportFileFromUrlTaskInput) {
        const identity = this.container.resolve(IdentityContext).getIdentity();
        const task: FileImportTaskDto = {
            id: `import-task-${MemoryFileImportRepository.nextId++}`,
            definitionId: FileImport.TASK_DEFINITION_ID,
            taskStatus: "pending",
            createdBy: { id: identity.id }
        };
        this.store.tasks.set(task.id, task);

        if (this.store.runTasks) {
            await this.run(task, input);
        }
        return Result.ok(FileImport.fromTask(task) as FileImport);
    }

    async get(id: string) {
        const task = this.store.tasks.get(id);
        const fileImport = task ? FileImport.fromTask(task) : null;
        if (!fileImport) {
            return Result.fail(new FileImportNotFoundError(id));
        }
        return Result.ok(fileImport);
    }

    async listActive(identityId: string) {
        const active: FileImport[] = [];
        for (const task of this.store.tasks.values()) {
            const fileImport = FileImport.fromTask(task);
            if (fileImport && fileImport.isActive() && fileImport.isStartedBy(identityId)) {
                active.push(fileImport);
            }
        }
        return Result.ok(active);
    }

    private async run(task: FileImportTaskDto, input: ImportFileFromUrlTaskInput) {
        const definition = this.container
            .resolveAll(TaskDefinition)
            .find(candidate => candidate.id === FileImport.TASK_DEFINITION_ID);
        if (!definition) {
            throw new Error("The import task isn't registered.");
        }
        const handler = this.container.resolveImplementation(definition.handler);
        const controller = {
            runtime: { isAborted: () => false, isCloseToTimeout: () => false },
            response: {
                done: (_message: string, output: unknown) => ({
                    status: TaskResultStatus.DONE,
                    output
                }),
                error: (error: unknown) => ({ status: TaskResultStatus.ERROR, error }),
                aborted: () => ({ status: TaskResultStatus.ABORTED })
            }
        };
        // Like the task runner, which calls every handler with authorization off.
        const identityContext = this.container.resolve(IdentityContext);
        const result: any = await identityContext.withoutAuthorization(() => {
            return handler.run({ input, definition, controller } as never);
        });
        if (result.status === TaskResultStatus.DONE) {
            task.taskStatus = "success";
            task.output = result.output;
            return;
        }
        task.taskStatus = "failed";
        task.output = { error: result.error };
    }
}

export interface ImportHandlerParams extends HandlerParams {
    network: ReturnType<typeof createNetwork>;
    store: ImportStore;
}

export const useImportHandler = (params: ImportHandlerParams) => {
    const { network, store, ...rest } = params;
    const registerRepository = (container: Container) => {
        container.registerInstance(
            FileImportRepository,
            new MemoryFileImportRepository(container, store)
        );
    };
    const plugins = [network.register, registerRepository, ...(rest.plugins || [])];
    return useToolHandler({ ...rest, plugins });
};
