import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { expectTypeOf } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { FolderModelProvider } from "./abstractions.js";
import { FoldersCache } from "./abstractions.js";
import { FoldersContext } from "./abstractions.js";
import { ListCache } from "./cache/index.js";
import { CreateFolderFeature } from "./createFolder/feature.js";
import { CreateFolderUseCase } from "./createFolder/abstractions.js";
import { GetFolderFeature } from "./getFolder/feature.js";
import { GetFolderUseCase } from "./getFolder/abstractions.js";
import type { Folder } from "~/domain/folder/Folder.js";
import { FolderNotFoundError } from "~/domain/folder/errors.js";
import type { FolderValidationError } from "~/domain/folder/errors.js";

const TYPE = "cms:article";

// Answers every GraphQL request with the given `aco` payload, or throws the given error.
function createClient(answer: { aco?: Record<string, unknown>; error?: unknown }) {
    const requests: unknown[] = [];
    const client: MainGraphQLClient.Interface = {
        execute: async (params: unknown) => {
            requests.push(params);
            if (answer.error) {
                throw answer.error;
            }
            return { aco: answer.aco } as any;
        }
    };
    return { client, requests };
}

function setup(answer: { aco?: Record<string, unknown>; error?: unknown }) {
    const container = new Container();
    const foldersCache = new ListCache<Folder>();
    const { client, requests } = createClient(answer);

    container.registerInstance(FoldersContext, { type: TYPE });
    container.registerInstance(FoldersCache, foldersCache);
    container.registerInstance(MainGraphQLClient, client);
    container.registerInstance(FolderModelProvider, {
        getModel: async () => ({}) as any,
        getGraphQLSelection: async () => "{ id }"
    });

    CreateFolderFeature.register(container);
    GetFolderFeature.register(container);

    return {
        foldersCache,
        requests,
        createFolder: container.resolve(CreateFolderUseCase),
        getFolder: container.resolve(GetFolderUseCase)
    };
}

const createParams: CreateFolderUseCase.Params = {
    title: "Documents",
    slug: "documents",
    type: TYPE,
    parentId: null,
    permissions: []
};

describe("Folder errors", () => {
    it("fails with the API's error code, message and data when the API answers with an error", async () => {
        const { createFolder, foldersCache } = setup({
            aco: {
                createFolder: {
                    data: null,
                    error: {
                        code: "Aco/Folder/ValidationError",
                        message: 'Folder with slug "documents" already exists at this level.',
                        data: { slug: "documents" }
                    }
                }
            }
        });

        const result = await createFolder.execute(createParams);

        expect(result.isFail()).toBe(true);
        // The repository wraps the gateway's error: same code, message and data, original as `reason`.
        expect(result.error).toBeInstanceOf(DomainError);
        const reason = (result.error as DomainError).reason;
        expect(reason).toBeInstanceOf(GatewayError);
        expect(reason).toMatchObject({
            code: "Aco/Folder/ValidationError",
            data: { slug: "documents" }
        });
        expect(result.error.code).toBe("Aco/Folder/ValidationError");
        expect(result.error.message).toBe(
            'Folder with slug "documents" already exists at this level.'
        );
        expect(result.error.data).toEqual({ slug: "documents" });
        expect(result.error.is("Aco/Folder/ValidationError")).toBe(true);
        expect(result.error.is("Aco/Folder/NotFound")).toBe(false);
        expect(foldersCache.hasItems()).toBe(false);

        if (result.error.is("Aco/Folder/ValidationError")) {
            expectTypeOf(result.error).toEqualTypeOf<FolderValidationError>();
        }
    });

    it("fails with a code the admin doesn't declare, keeping its code and data", async () => {
        const issues = [{ validatorId: "naming", details: ["Use lowercase."] }];
        const { createFolder } = setup({
            aco: {
                createFolder: {
                    data: null,
                    error: {
                        code: "CUSTOM_FOLDER_RULE",
                        message: "A custom rule rejected the folder.",
                        data: { issues }
                    }
                }
            }
        });

        const result = await createFolder.execute(createParams);

        expect(result.isFail()).toBe(true);
        expect(result.error.is("CUSTOM_FOLDER_RULE")).toBe(true);
        if (result.error.is("CUSTOM_FOLDER_RULE")) {
            expectTypeOf(result.error).toExtend<DomainError>();
            expect(result.error.data).toEqual({ issues });
        }
    });

    it("fails with the default code and the original message when the client fails", async () => {
        const { createFolder } = setup({ error: new Error("Network error: Failed to fetch") });

        const result = await createFolder.execute(createParams);

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.code).toBe("Core/Error/Unknown");
        expect(result.error.message).toBe("Network error: Failed to fetch");
    });

    it("returns the created folder and caches it", async () => {
        const { createFolder, foldersCache } = setup({
            aco: {
                createFolder: {
                    data: { id: "folder-1", title: "Documents", slug: "documents", type: TYPE },
                    error: null
                }
            }
        });

        const result = await createFolder.execute(createParams);

        expect(result.isOk()).toBe(true);
        expect(result.value.id).toBe("folder-1");
        expect(foldersCache.getItem(f => f.id === "folder-1")).toBeDefined();
    });

    it("fails with FolderNotFoundError when the API answers with no folder", async () => {
        const { getFolder } = setup({
            aco: {
                getFolder: { data: null, error: null }
            }
        });

        const result = await getFolder.execute("missing-folder");

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(FolderNotFoundError);
        expect(result.error.is("Aco/Folder/NotFound")).toBe(true);
        expect(result.error.is("Aco/Folder/ValidationError")).toBe(false);
        if (result.error.is("Aco/Folder/NotFound")) {
            expect(result.error.data.folder.id).toBe("missing-folder");
        }
    });

    it("recognizes the API's NotFound error by its code, with its data", async () => {
        const { getFolder } = setup({
            aco: {
                getFolder: {
                    data: null,
                    error: {
                        code: "Aco/Folder/NotFound",
                        message: "Folder not found!",
                        data: { folder: { id: "folder-2" } }
                    }
                }
            }
        });

        const result = await getFolder.execute("folder-2");

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        if (result.error.is("Aco/Folder/NotFound")) {
            expectTypeOf(result.error.data.folder.id).toEqualTypeOf<string>();
            expect(result.error.data.folder.id).toBe("folder-2");
        } else {
            throw new Error("Expected the NotFound error.");
        }
    });
});
