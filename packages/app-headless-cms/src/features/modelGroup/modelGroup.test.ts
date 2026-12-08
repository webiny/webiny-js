import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import { GroupNotFoundError } from "~/domain/contentModelGroup/errors.js";
import { ModelGroupFeature } from "./feature.js";
import { ModelGroupsCache } from "./abstractions.js";
import { ListModelGroupsUseCase } from "./listModelGroups/abstractions.js";
import { type ModelGroupDto } from "./listModelGroups/abstractions.js";
import { GetModelGroupUseCase } from "./getModelGroup/abstractions.js";
import { CreateModelGroupUseCase } from "./createModelGroup/abstractions.js";
import { UpdateModelGroupUseCase } from "./updateModelGroup/abstractions.js";
import { DeleteModelGroupUseCase } from "./deleteModelGroup/abstractions.js";

const group = (id: string, name = `Group ${id}`): ModelGroupDto => ({
    id,
    name,
    slug: id,
    description: "",
    icon: "fas/star",
    createdOn: "2026-01-01T00:00:00.000Z",
    plugin: false,
    createdBy: { id: "admin", displayName: "Admin", type: "admin" },
    contentModels: []
});

function setup() {
    const client = { execute: vi.fn() };
    const container = new Container();
    container.registerInstance(CmsGraphQLClient, client);
    ModelGroupFeature.register(container);
    return {
        client,
        cache: container.resolve(ModelGroupsCache),
        resolve: <T>(abstraction: any): T => container.resolve(abstraction)
    };
}

const envelope = (field: string, data: unknown, error: unknown = null) => ({
    [field]: { data, error }
});

describe("ListModelGroupsUseCase", () => {
    it("fills the cache and serves the next call from it", async () => {
        const { client, cache, resolve } = setup();
        client.execute.mockResolvedValue(envelope("listContentModelGroups", [group("blog")]));
        const useCase = resolve<ListModelGroupsUseCase.Interface>(ListModelGroupsUseCase);

        const first = await useCase.execute();
        const second = await useCase.execute();

        expect(first.value).toEqual([group("blog")]);
        expect(second.value).toEqual([group("blog")]);
        expect(cache.getItems()).toEqual([group("blog")]);
        expect(client.execute).toHaveBeenCalledTimes(1);
    });

    it("fails with the API's error and leaves the cache empty", async () => {
        const { client, cache, resolve } = setup();
        client.execute.mockResolvedValue(
            envelope("listContentModelGroups", null, {
                code: "Cms/ModelGroup/NotAuthorized",
                message: "Not allowed to access content model groups."
            })
        );

        const result =
            await resolve<ListModelGroupsUseCase.Interface>(ListModelGroupsUseCase).execute();

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Cms/ModelGroup/NotAuthorized")).toBe(true);
        expect(cache.hasItems()).toBe(false);
    });
});

describe("GetModelGroupUseCase", () => {
    it("returns the group and adds it to the cache", async () => {
        const { client, cache, resolve } = setup();
        client.execute.mockResolvedValue(envelope("contentModelGroup", group("blog")));

        const result =
            await resolve<GetModelGroupUseCase.Interface>(GetModelGroupUseCase).execute("blog");

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(group("blog"));
        expect(cache.getItems()).toEqual([group("blog")]);
    });

    it("fails with GroupNotFoundError when the API returns no group", async () => {
        const { client, cache, resolve } = setup();
        client.execute.mockResolvedValue(envelope("contentModelGroup", null));

        const result =
            await resolve<GetModelGroupUseCase.Interface>(GetModelGroupUseCase).execute("missing");

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(GroupNotFoundError);
        expect(result.error.is("Cms/ModelGroup/NotFound")).toBe(true);
        expect(cache.hasItems()).toBe(false);
    });
});

describe("CreateModelGroupUseCase", () => {
    const params = { name: "Blog", slug: "blog", icon: "fas/star" };

    it("adds the created group to the cache", async () => {
        const { client, cache, resolve } = setup();
        client.execute.mockResolvedValue(envelope("contentModelGroup", group("blog", "Blog")));

        const result =
            await resolve<CreateModelGroupUseCase.Interface>(CreateModelGroupUseCase).execute(
                params
            );

        expect(result.isOk()).toBe(true);
        expect(cache.getItems()).toEqual([group("blog", "Blog")]);
    });

    it("fails with the API's validation error and its invalid fields, and caches nothing", async () => {
        const { client, cache, resolve } = setup();
        const invalidFields = {
            slug: { code: "too_small", message: "Slug is required.", data: { path: ["slug"] } }
        };
        client.execute.mockResolvedValue(
            envelope("contentModelGroup", null, {
                code: "Cms/ModelGroup/ValidationFailed",
                message: "Validation failed.",
                data: { invalidFields }
            })
        );

        const result =
            await resolve<CreateModelGroupUseCase.Interface>(CreateModelGroupUseCase).execute(
                params
            );

        expect(result.isFail()).toBe(true);
        const error = result.error;
        expect(error.is("Cms/ModelGroup/ValidationFailed")).toBe(true);
        if (error.is("Cms/ModelGroup/ValidationFailed")) {
            expect(error.data.invalidFields).toEqual(invalidFields);
        }
        expect(cache.hasItems()).toBe(false);
    });

    it("fails with the fallback message when the API returns no group", async () => {
        const { client, resolve } = setup();
        client.execute.mockResolvedValue(envelope("contentModelGroup", null));

        const result =
            await resolve<CreateModelGroupUseCase.Interface>(CreateModelGroupUseCase).execute(
                params
            );

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.message).toBe("Could not create model group.");
    });
});

describe("UpdateModelGroupUseCase", () => {
    it("sends the id apart from the data and merges the result into the cache", async () => {
        const { client, cache, resolve } = setup();
        cache.addItems([
            { ...group("blog"), contentModels: [{ modelId: "a", name: "A", icon: "" }] }
        ]);
        // The update's answer has no `contentModels`.
        const updated: Partial<ModelGroupDto> = group("blog", "Renamed");
        delete updated.contentModels;
        client.execute.mockResolvedValue(envelope("contentModelGroup", updated));

        const result = await resolve<UpdateModelGroupUseCase.Interface>(
            UpdateModelGroupUseCase
        ).execute({ id: "blog", name: "Renamed", slug: "blog", icon: "fas/star" });

        expect(result.isOk()).toBe(true);
        expect(client.execute.mock.calls[0][0].variables).toEqual({
            id: "blog",
            data: { name: "Renamed", slug: "blog", icon: "fas/star" }
        });
        const cached = cache.getItem(item => item.id === "blog");
        expect(cached?.name).toBe("Renamed");
        // Fields the update doesn't return are kept from the cached group.
        expect(cached?.contentModels).toEqual([{ modelId: "a", name: "A", icon: "" }]);
    });

    it("fails with the API's error and leaves the cache as it was", async () => {
        const { client, cache, resolve } = setup();
        cache.addItems([group("blog")]);
        client.execute.mockResolvedValue(
            envelope("contentModelGroup", null, {
                code: "Cms/ModelGroup/CannotUpdateCodeGroup",
                message: 'Cannot update code-defined group "blog"'
            })
        );

        const result = await resolve<UpdateModelGroupUseCase.Interface>(
            UpdateModelGroupUseCase
        ).execute({ id: "blog", name: "Renamed", slug: "blog", icon: "fas/star" });

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Cms/ModelGroup/CannotUpdateCodeGroup")).toBe(true);
        expect(cache.getItem(item => item.id === "blog")?.name).toBe("Group blog");
    });
});

describe("DeleteModelGroupUseCase", () => {
    it("removes the deleted group from the cache", async () => {
        const { client, cache, resolve } = setup();
        cache.addItems([group("blog"), group("news")]);
        client.execute.mockResolvedValue(envelope("deleteContentModelGroup", true));

        const result =
            await resolve<DeleteModelGroupUseCase.Interface>(DeleteModelGroupUseCase).execute(
                "blog"
            );

        expect(result.isOk()).toBe(true);
        expect(cache.getItems().map(item => item.id)).toEqual(["news"]);
    });

    it("fails when the API answers false, and keeps the group", async () => {
        const { client, cache, resolve } = setup();
        cache.addItems([group("blog")]);
        client.execute.mockResolvedValue(envelope("deleteContentModelGroup", false));

        const result =
            await resolve<DeleteModelGroupUseCase.Interface>(DeleteModelGroupUseCase).execute(
                "blog"
            );

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.message).toBe("Could not delete model group.");
        expect(cache.getItems()).toHaveLength(1);
    });

    it("fails with the API's refusal, and keeps the group", async () => {
        const { client, cache, resolve } = setup();
        cache.addItems([group("blog")]);
        client.execute.mockResolvedValue(
            envelope("deleteContentModelGroup", null, {
                code: "Cms/ModelGroup/HasModels",
                message: "Cannot delete this group because there are models that belong to it."
            })
        );

        const result =
            await resolve<DeleteModelGroupUseCase.Interface>(DeleteModelGroupUseCase).execute(
                "blog"
            );

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Cms/ModelGroup/HasModels")).toBe(true);
        expect(cache.getItems()).toHaveLength(1);
    });
});
