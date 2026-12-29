import { DomainError } from "@webiny/feature/admin";
import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import type { CmsModel } from "~/types.js";
import { ModelNotFoundError } from "~/domain/contentModel/errors.js";
import { ModelFeature } from "./feature.js";
import { ModelsCache } from "./abstractions.js";
import { GetModelUseCase } from "./getModel/abstractions.js";
import { ListModelsUseCase } from "./listModels/abstractions.js";
import { CreateModelUseCase } from "./createModel/abstractions.js";
import { DeleteModelUseCase } from "./deleteModel/abstractions.js";
import { ExportModelsUseCase } from "./exportModels/abstractions.js";
import { ImportModelsUseCase, ValidateImportUseCase } from "./importModels/abstractions.js";

const article = {
    modelId: "article",
    name: "Article",
    fields: [],
    isBeingDeleted: false
} as unknown as CmsModel;

function setup() {
    const client = { execute: vi.fn() };
    const container = new Container();
    container.registerInstance(CmsGraphQLClient, client);
    ModelFeature.register(container);
    return {
        client,
        cache: container.resolve(ModelsCache),
        resolve: <T>(abstraction: any): T => container.resolve(abstraction)
    };
}

const envelope = (field: string, data: unknown, error: unknown = null) => ({
    [field]: { data, error }
});

describe("GetModelUseCase", () => {
    it("returns the model", async () => {
        const { client, resolve } = setup();
        client.execute.mockResolvedValue(envelope("getContentModel", article));

        const result = await resolve<GetModelUseCase.Interface>(GetModelUseCase).execute({
            modelId: "article"
        });

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(article);
        expect(client.execute.mock.calls[0][0].variables).toEqual({ modelId: "article" });
    });

    it("fails with ModelNotFoundError when the API returns no model", async () => {
        const { client, resolve } = setup();
        client.execute.mockResolvedValue(envelope("getContentModel", null));

        const result = await resolve<GetModelUseCase.Interface>(GetModelUseCase).execute({
            modelId: "missing"
        });

        expect(result.isFail()).toBe(true);
        const error = result.error;
        expect(error).toBeInstanceOf(ModelNotFoundError);
        expect(error.is("Cms/Model/NotFound")).toBe(true);
        expect(error.message).toBe(`Model "missing" was not found!`);
    });

    it("passes the API's error code and data through", async () => {
        const { client, resolve } = setup();
        client.execute.mockResolvedValue(
            envelope("getContentModel", null, {
                code: "Cms/Model/NotAuthorized",
                message: 'Not allowed to access content model "article".',
                data: { modelId: "article" }
            })
        );

        const result = await resolve<GetModelUseCase.Interface>(GetModelUseCase).execute({
            modelId: "article"
        });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.is("Cms/Model/NotAuthorized")).toBe(true);
        expect(result.error.message).toBe('Not allowed to access content model "article".');
        expect(result.error.data).toEqual({ modelId: "article" });
    });

    it("fails with Core/Error/Unknown when the client throws an error without a code", async () => {
        const { client, resolve } = setup();
        client.execute.mockRejectedValue(new Error("Network error: offline"));

        const result = await resolve<GetModelUseCase.Interface>(GetModelUseCase).execute({
            modelId: "article"
        });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.code).toBe("Core/Error/Unknown");
        expect(result.error.message).toBe("Network error: offline");
    });
});

describe("CreateModelUseCase", () => {
    const params = { name: "Article", singularApiName: "Article", group: "blog" };

    it("adds the created model to the cache", async () => {
        const { client, cache, resolve } = setup();
        client.execute.mockResolvedValue(envelope("createContentModel", article));

        const result =
            await resolve<CreateModelUseCase.Interface>(CreateModelUseCase).execute(params);

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(article);
        expect(cache.getItems()).toEqual([article]);
    });

    it("fails with the API's validation error and its invalid fields, and caches nothing", async () => {
        const { client, cache, resolve } = setup();
        const invalidFields = {
            singularApiName: {
                code: "invalid_string",
                message: "The Singular API Name value is not valid.",
                data: { path: ["singularApiName"] }
            }
        };
        client.execute.mockResolvedValue(
            envelope("createContentModel", null, {
                code: "Cms/Model/ValidationError",
                message: "Validation failed.",
                data: { invalidFields }
            })
        );

        const result =
            await resolve<CreateModelUseCase.Interface>(CreateModelUseCase).execute(params);

        expect(result.isFail()).toBe(true);
        const error = result.error;
        expect(error.is("Cms/Model/ValidationError")).toBe(true);
        if (error.is("Cms/Model/ValidationError")) {
            expect(error.data?.invalidFields).toEqual(invalidFields);
        }
        expect(error.message).toBe("Validation failed.");
        expect(cache.hasItems()).toBe(false);
    });
});

describe("ListModelsUseCase", () => {
    it("fills the cache and serves the next call from it", async () => {
        const { client, cache, resolve } = setup();
        client.execute.mockResolvedValue(envelope("listContentModels", [article]));
        const useCase = resolve<ListModelsUseCase.Interface>(ListModelsUseCase);

        const first = await useCase.execute();
        const second = await useCase.execute();

        expect(first.value).toEqual([article]);
        expect(second.value).toEqual([article]);
        expect(cache.getItems()).toEqual([article]);
        expect(client.execute).toHaveBeenCalledTimes(1);
    });

    it("sends one request for calls made at the same time, and a new one after a failure", async () => {
        const { client, resolve } = setup();
        const useCase = resolve<ListModelsUseCase.Interface>(ListModelsUseCase);
        client.execute.mockResolvedValueOnce(
            envelope("listContentModels", null, { code: "ERR", message: "Boom", data: null })
        );

        const failed = await Promise.all([useCase.execute(), useCase.execute()]);

        expect(failed.map(result => result.isFail())).toEqual([true, true]);
        expect(client.execute).toHaveBeenCalledTimes(1);

        client.execute.mockResolvedValueOnce(envelope("listContentModels", [article]));
        const loaded = await Promise.all([useCase.execute(), useCase.execute()]);

        expect(loaded.map(result => result.value)).toEqual([[article], [article]]);
        expect(client.execute).toHaveBeenCalledTimes(2);
    });

    it("fails with the API's error and leaves the cache empty", async () => {
        const { client, cache, resolve } = setup();
        client.execute.mockResolvedValue(
            envelope("listContentModels", null, {
                code: "Cms/Model/NotAuthorized",
                message: "Not allowed to access content models."
            })
        );

        const result = await resolve<ListModelsUseCase.Interface>(ListModelsUseCase).execute();

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Cms/Model/NotAuthorized")).toBe(true);
        expect(cache.hasItems()).toBe(false);
    });
});

describe("DeleteModelUseCase", () => {
    const blockedData = {
        modelId: "article",
        workflows: [{ id: "wf1", name: "Article review" }]
    };

    it("marks the model as being deleted and sends the model id and the confirmation", async () => {
        const { client, cache, resolve } = setup();
        cache.setItems([article]);
        const task = { id: "task-1", status: "pending", deleted: 0, total: 3 };
        client.execute.mockResolvedValue(envelope("fullyDeleteModel", task));

        const result = await resolve<DeleteModelUseCase.Interface>(DeleteModelUseCase).execute(
            "article",
            "delete article"
        );

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(task);
        expect(client.execute.mock.calls[0][0].variables).toEqual({
            modelId: "article",
            confirmation: "delete article"
        });
        expect(cache.getItem(m => m.modelId === "article")?.isBeingDeleted).toBe(true);
    });

    it("fails with an extension's refusal, keeping its code, message and data", async () => {
        const { client, cache, resolve } = setup();
        cache.setItems([article]);
        client.execute.mockResolvedValue(
            envelope("fullyDeleteModel", null, {
                message: "The model is used by a workflow.",
                code: "Workflows/Model/BoundToWorkflow",
                data: blockedData
            })
        );

        const result = await resolve<DeleteModelUseCase.Interface>(DeleteModelUseCase).execute(
            "article",
            "delete article"
        );

        expect(result.isFail()).toBe(true);
        const error = result.error;
        expect(error).toBeInstanceOf(DomainError);
        expect((error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(error.is("Workflows/Model/BoundToWorkflow")).toBe(true);
        expect(error.message).toBe("The model is used by a workflow.");
        expect(error.data).toEqual(blockedData);
        expect(cache.getItem(m => m.modelId === "article")?.isBeingDeleted).toBe(false);
    });
});

describe("ExportModelsUseCase", () => {
    it("returns the parsed export", async () => {
        const { client, resolve } = setup();
        const exported = { models: [article], groups: [] };
        client.execute.mockResolvedValue(envelope("exportStructure", JSON.stringify(exported)));

        const result = await resolve<ExportModelsUseCase.Interface>(ExportModelsUseCase).execute([
            "article"
        ]);

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(exported);
        expect(client.execute.mock.calls[0][0].variables).toEqual({ models: ["article"] });
    });

    it("fails with Cms/Model/ExportInvalid when the export isn't JSON", async () => {
        const { client, resolve } = setup();
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
        client.execute.mockResolvedValue(envelope("exportStructure", "not json"));

        const result = await resolve<ExportModelsUseCase.Interface>(ExportModelsUseCase).execute();

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Cms/Model/ExportInvalid")).toBe(true);
        consoleError.mockRestore();
    });

    it("fails with the API's error", async () => {
        const { client, resolve } = setup();
        client.execute.mockResolvedValue(
            envelope("exportStructure", null, {
                code: "Cms/Model/NotAuthorized",
                message: "Not allowed to access content models.",
                data: null
            })
        );

        const result = await resolve<ExportModelsUseCase.Interface>(ExportModelsUseCase).execute();

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.is("Cms/Model/NotAuthorized")).toBe(true);
    });
});

describe("ValidateImportUseCase and ImportModelsUseCase", () => {
    const data = { models: [], groups: [] } as any;

    it("validate passes the API's error code and data through", async () => {
        const { client, resolve } = setup();
        client.execute.mockResolvedValue(
            envelope("validateImportStructure", null, {
                code: "Cms/Model/ValidationError",
                message: "Invalid structure.",
                data: { invalidFields: { models: { code: "x", message: "Bad", data: null } } }
            })
        );

        const result =
            await resolve<ValidateImportUseCase.Interface>(ValidateImportUseCase).execute(data);

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Cms/Model/ValidationError")).toBe(true);
        expect(result.error.message).toBe("Invalid structure.");
        expect(result.error.data).toEqual({
            invalidFields: { models: { code: "x", message: "Bad", data: null } }
        });
    });

    it("validate returns the validation answer, including per-model errors", async () => {
        const { client, resolve } = setup();
        const answer = {
            groups: [],
            models: [{ model: { modelId: "article" }, action: "create", error: null }],
            message: "Ok"
        };
        client.execute.mockResolvedValue(envelope("validateImportStructure", answer));

        const result =
            await resolve<ValidateImportUseCase.Interface>(ValidateImportUseCase).execute(data);

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(answer);
    });

    it("validate fails with the fallback message when the API returns no data", async () => {
        const { client, resolve } = setup();
        client.execute.mockResolvedValue(envelope("validateImportStructure", null));

        const result =
            await resolve<ValidateImportUseCase.Interface>(ValidateImportUseCase).execute(data);

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.code).toBe("Core/Error/Unknown");
        expect(result.error.message).toBe("Could not validate import structure.");
    });

    it("import passes the API's error code through", async () => {
        const { client, resolve } = setup();
        client.execute.mockResolvedValue(
            envelope("importStructure", null, {
                code: "Cms/Model/NotAuthorized",
                message: "Not allowed.",
                data: null
            })
        );

        const result =
            await resolve<ImportModelsUseCase.Interface>(ImportModelsUseCase).execute(data);

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Cms/Model/NotAuthorized")).toBe(true);
        expect(result.error.message).toBe("Not allowed.");
    });

    it("import fails with the fallback message when the API returns no data", async () => {
        const { client, resolve } = setup();
        client.execute.mockResolvedValue(envelope("importStructure", null));

        const result =
            await resolve<ImportModelsUseCase.Interface>(ImportModelsUseCase).execute(data);

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Core/Error/Unknown");
        expect(result.error.message).toBe("Could not import structure.");
    });
});
