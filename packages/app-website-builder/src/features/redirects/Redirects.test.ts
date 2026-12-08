import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { Redirect } from "~/domain/Redirect/Redirect.js";
import { RedirectNotFoundError } from "~/domain/Redirect/errors.js";
import { RedirectsListCache } from "~/features/redirects/shared/abstractions.js";
import { CreateRedirectUseCase as CreateRedirectAbstraction } from "./createRedirect/abstractions.js";
import { CreateRedirectUseCase } from "./createRedirect/CreateRedirectUseCase.js";
import { CreateRedirectRepository } from "./createRedirect/CreateRedirectRepository.js";
import { CreateRedirectGateway } from "./createRedirect/CreateRedirectGateway.js";
import { UpdateRedirectUseCase as UpdateRedirectAbstraction } from "./updateRedirect/abstractions.js";
import { UpdateRedirectUseCase } from "./updateRedirect/UpdateRedirectUseCase.js";
import { UpdateRedirectRepository } from "./updateRedirect/UpdateRedirectRepository.js";
import { UpdateRedirectGateway } from "./updateRedirect/UpdateRedirectGateway.js";
import { DeleteRedirectUseCase as DeleteRedirectAbstraction } from "./deleteRedirect/abstractions.js";
import { DeleteRedirectUseCase } from "./deleteRedirect/DeleteRedirectUseCase.js";
import { DeleteRedirectRepository } from "./deleteRedirect/DeleteRedirectRepository.js";
import { DeleteRedirectGateway } from "./deleteRedirect/DeleteRedirectGateway.js";
import { MoveRedirectUseCase as MoveRedirectAbstraction } from "./moveRedirect/abstractions.js";
import { MoveRedirectUseCase } from "./moveRedirect/MoveRedirectUseCase.js";
import { MoveRedirectRepository } from "./moveRedirect/MoveRedirectRepository.js";
import { MoveRedirectGateway } from "./moveRedirect/MoveRedirectGateway.js";
import { ListRedirectsUseCase as ListRedirectsAbstraction } from "./listRedirects/abstractions.js";
import { ListRedirectsUseCase } from "./listRedirects/ListRedirectsUseCase.js";
import { ListRedirectsRepository } from "./listRedirects/ListRedirectsRepository.js";
import { ListRedirectsGateway } from "./listRedirects/ListRedirectsGateway.js";
import { GetRedirectUseCase as GetRedirectAbstraction } from "./getRedirect/abstractions.js";
import { GetRedirectUseCase } from "./getRedirect/GetRedirectUseCase.js";
import { GetRedirectRepository } from "./getRedirect/GetRedirectRepository.js";

const EXISTING = {
    id: "redirect-1",
    location: { folderId: "root" },
    redirectFrom: "/old",
    redirectTo: "/new",
    redirectType: "permanent",
    isEnabled: true
};

const INPUT = {
    location: { folderId: "root" },
    redirectFrom: "/from",
    redirectTo: "/to",
    redirectType: "permanent",
    isEnabled: true
};

const validationError = {
    code: "WebsiteBuilder/Redirect/ValidationError",
    message: "Redirect validation error: Value must be unique.",
    data: { field: "redirectFrom" }
};

type Answer = { envelope?: Record<string, unknown>; error?: unknown };

/*
 * Runs the real gateways, repositories and use cases. Only the GraphQL client is mocked: it
 * answers every operation with the given envelope, or throws the given error.
 */
function setup(answer: Answer) {
    const client: MainGraphQLClient.Interface = {
        execute: async ({ query }: { query: string }) => {
            if (answer.error) {
                throw answer.error;
            }
            const operation = [
                "createRedirect",
                "updateRedirect",
                "deleteRedirect",
                "moveRedirect",
                "listRedirects"
            ].find(name => query.includes(`${name}(`))!;
            return { websiteBuilder: { [operation]: answer.envelope } } as any;
        }
    } as MainGraphQLClient.Interface;

    const cache = new ListCache<Redirect>("id");
    cache.addItems([Redirect.create(EXISTING)]);

    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.registerInstance(RedirectsListCache, cache);
    container.register(CreateRedirectGateway).inSingletonScope();
    container.register(CreateRedirectRepository).inSingletonScope();
    container.register(CreateRedirectUseCase);
    container.register(UpdateRedirectGateway).inSingletonScope();
    container.register(UpdateRedirectRepository).inSingletonScope();
    container.register(UpdateRedirectUseCase);
    container.register(DeleteRedirectGateway).inSingletonScope();
    container.register(DeleteRedirectRepository).inSingletonScope();
    container.register(DeleteRedirectUseCase);
    container.register(MoveRedirectGateway).inSingletonScope();
    container.register(MoveRedirectRepository).inSingletonScope();
    container.register(MoveRedirectUseCase);
    container.register(ListRedirectsGateway).inSingletonScope();
    container.register(ListRedirectsRepository).inSingletonScope();
    container.register(ListRedirectsUseCase);
    container.register(GetRedirectRepository).inSingletonScope();
    container.register(GetRedirectUseCase);

    return {
        cache,
        createRedirect: container.resolve(CreateRedirectAbstraction),
        updateRedirect: container.resolve(UpdateRedirectAbstraction),
        deleteRedirect: container.resolve(DeleteRedirectAbstraction),
        moveRedirect: container.resolve(MoveRedirectAbstraction),
        listRedirects: container.resolve(ListRedirectsAbstraction),
        getRedirect: container.resolve(GetRedirectAbstraction)
    };
}

const ids = (cache: ListCache<Redirect>) => cache.getItems().map(item => item.id);

describe("Redirects", () => {
    describe("create", () => {
        it("fails with the API's code, message and data, and adds nothing to the list", async () => {
            const { createRedirect, cache } = setup({
                envelope: { data: null, error: validationError }
            });

            const result = await createRedirect.execute(INPUT);

            expect(result.isFail()).toBe(true);
            expect(result.error).toBeInstanceOf(DomainError);
            expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
            expect(result.error.code).toBe(validationError.code);
            expect(result.error.message).toBe(validationError.message);
            expect(result.error.data).toEqual(validationError.data);
            expect(result.error.is("WebsiteBuilder/Redirect/ValidationError")).toBe(true);
            expect(ids(cache)).toEqual(["redirect-1"]);
        });

        it("fails with the default gateway code and the original message when the client fails", async () => {
            const { createRedirect } = setup({
                error: new Error("Network error: Failed to fetch")
            });

            const result = await createRedirect.execute(INPUT);

            expect(result.isFail()).toBe(true);
            expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
            expect(result.error.message).toBe("Network error: Failed to fetch");
        });

        it("returns the created redirect and adds it to the list", async () => {
            const { createRedirect, cache } = setup({
                envelope: { data: { ...INPUT, id: "redirect-2" }, error: null }
            });

            const result = await createRedirect.execute(INPUT);

            expect(result.isOk()).toBe(true);
            expect(result.value.id).toBe("redirect-2");
            expect(ids(cache)).toContain("redirect-2");
        });
    });

    describe("update", () => {
        const params = { ...EXISTING, redirectTo: "/changed" };

        it("fails with RedirectNotFoundError when the API returns no redirect and no error", async () => {
            const { updateRedirect, cache } = setup({ envelope: { data: null, error: null } });

            const result = await updateRedirect.execute(params);

            expect(result.isFail()).toBe(true);
            expect(result.error).toBeInstanceOf(RedirectNotFoundError);
            expect(result.error.is("WebsiteBuilder/Redirect/NotFound")).toBe(true);
            expect(cache.getItem(item => item.id === "redirect-1")?.redirectTo).toBe("/new");
        });

        it("fails with the API's error and keeps the cached redirect unchanged", async () => {
            const { updateRedirect, cache } = setup({
                envelope: { data: null, error: validationError }
            });

            const result = await updateRedirect.execute(params);

            expect(result.isFail()).toBe(true);
            expect(result.error.is("WebsiteBuilder/Redirect/ValidationError")).toBe(true);
            expect(cache.getItem(item => item.id === "redirect-1")?.redirectTo).toBe("/new");
        });

        it("returns the updated redirect and updates the list", async () => {
            const { updateRedirect, cache } = setup({ envelope: { data: params, error: null } });

            const result = await updateRedirect.execute(params);

            expect(result.isOk()).toBe(true);
            expect(cache.getItem(item => item.id === "redirect-1")?.redirectTo).toBe("/changed");
        });
    });

    describe("delete and move", () => {
        const notFound = {
            code: "WebsiteBuilder/Redirect/NotFound",
            message: 'Redirect with id "redirect-1" not found!',
            data: null
        };

        it("delete fails with the API's error and keeps the redirect in the list", async () => {
            const { deleteRedirect, cache } = setup({ envelope: { data: null, error: notFound } });

            const result = await deleteRedirect.execute({ id: "redirect-1" });

            expect(result.isFail()).toBe(true);
            expect(result.error.is("WebsiteBuilder/Redirect/NotFound")).toBe(true);
            expect(result.error.message).toBe(notFound.message);
            expect(ids(cache)).toEqual(["redirect-1"]);
        });

        it("delete removes the redirect from the list", async () => {
            const { deleteRedirect, cache } = setup({ envelope: { data: true, error: null } });

            const result = await deleteRedirect.execute({ id: "redirect-1" });

            expect(result.isOk()).toBe(true);
            expect(ids(cache)).toEqual([]);
        });

        it("move fails with the API's error and keeps the redirect in the list", async () => {
            const { moveRedirect, cache } = setup({ envelope: { data: null, error: notFound } });

            const result = await moveRedirect.execute({ id: "redirect-1", folderId: "folder-1" });

            expect(result.isFail()).toBe(true);
            expect(result.error.code).toBe(notFound.code);
            expect(ids(cache)).toEqual(["redirect-1"]);
        });
    });

    describe("list", () => {
        it("fails with the API's code and data", async () => {
            const { listRedirects } = setup({
                envelope: {
                    data: null,
                    meta: null,
                    error: {
                        code: "WebsiteBuilder/Redirect/NotAuthorized",
                        message: "Not authorized!",
                        data: { reason: "no-access" }
                    }
                }
            });

            const result = await listRedirects.execute({});

            expect(result.isFail()).toBe(true);
            expect(result.error.is("WebsiteBuilder/Redirect/NotAuthorized")).toBe(true);
            expect(result.error.data).toEqual({ reason: "no-access" });
        });

        it("returns the redirects and their meta", async () => {
            const meta = { cursor: null, totalCount: 1, hasMoreItems: false };
            const { listRedirects, cache } = setup({
                envelope: { data: [{ ...INPUT, id: "redirect-3" }], meta, error: null }
            });

            const result = await listRedirects.execute({});

            expect(result.isOk()).toBe(true);
            expect(result.value.data.map(item => item.id)).toEqual(["redirect-3"]);
            expect(result.value.meta).toEqual(meta);
            expect(ids(cache)).toContain("redirect-3");
        });
    });

    describe("get", () => {
        it("returns a redirect from the list", () => {
            const { getRedirect } = setup({});

            const result = getRedirect.execute({ id: "redirect-1" });

            expect(result.isOk()).toBe(true);
            expect(result.value.title).toBe("/old -> /new");
        });

        it("fails with RedirectNotFoundError for a redirect that isn't in the list", () => {
            const { getRedirect } = setup({});

            const result = getRedirect.execute({ id: "missing" });

            expect(result.isFail()).toBe(true);
            expect(result.error).toBeInstanceOf(RedirectNotFoundError);
            expect(result.error.is("WebsiteBuilder/Redirect/NotFound")).toBe(true);
        });
    });
});
