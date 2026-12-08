import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { Redirect } from "~/domain/Redirect/Redirect.js";
import { RedirectsListCache } from "~/features/redirects/shared/abstractions.js";
import { DeleteRedirectGateway } from "./deleteRedirect/DeleteRedirectGateway.js";
import { DeleteRedirectRepository } from "./deleteRedirect/DeleteRedirectRepository.js";
import { MoveRedirectGateway } from "./moveRedirect/MoveRedirectGateway.js";
import { MoveRedirectRepository } from "./moveRedirect/MoveRedirectRepository.js";
import { BulkDeleteRedirectsByIdsUseCase as BulkDeleteAbstraction } from "./bulkDeleteRedirectsByIds/abstractions.js";
import { BulkDeleteRedirectsByIdsUseCase } from "./bulkDeleteRedirectsByIds/BulkDeleteRedirectsByIdsUseCase.js";
import { BulkMoveRedirectsByIdsUseCase as BulkMoveAbstraction } from "./bulkMoveRedirectsByIds/abstractions.js";
import { BulkMoveRedirectsByIdsUseCase } from "./bulkMoveRedirectsByIds/BulkMoveRedirectsByIdsUseCase.js";

const notAuthorized = {
    code: "WebsiteBuilder/Redirect/NotAuthorizedError",
    message: "Not authorized!",
    data: { reason: "read-only" }
};

/*
 * The real gateways, repositories and bulk use cases. Only the GraphQL client is mocked: it
 * rejects the redirects listed in `failing` with the API's error envelope and accepts the others.
 * It also records how many operations were in flight at once.
 */
function setup(redirectIds: string[], failing: string[] = []) {
    const calls: { operation: string; variables: Record<string, string> }[] = [];
    let inFlight = 0;
    let maxInFlight = 0;

    const client = {
        execute: async ({ query, variables }: { query: string; variables: any }) => {
            const operation = query.includes("deleteRedirect(") ? "deleteRedirect" : "moveRedirect";
            calls.push({ operation, variables });
            inFlight++;
            maxInFlight = Math.max(maxInFlight, inFlight);
            await new Promise(resolve => setTimeout(resolve, 1));
            inFlight--;
            const envelope = failing.includes(variables.id)
                ? { data: null, error: notAuthorized }
                : { data: true, error: null };
            return { websiteBuilder: { [operation]: envelope } };
        }
    } as unknown as MainGraphQLClient.Interface;

    const cache = new ListCache<Redirect>("id");
    cache.addItems(redirectIds.map(id => Redirect.create({ id, redirectFrom: `/${id}` })));

    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.registerInstance(RedirectsListCache, cache);
    container.register(DeleteRedirectGateway).inSingletonScope();
    container.register(DeleteRedirectRepository).inSingletonScope();
    container.register(MoveRedirectGateway).inSingletonScope();
    container.register(MoveRedirectRepository).inSingletonScope();
    container.register(BulkDeleteRedirectsByIdsUseCase);
    container.register(BulkMoveRedirectsByIdsUseCase);

    return {
        calls,
        cache,
        maxInFlight: () => maxInFlight,
        bulkDelete: container.resolve(BulkDeleteAbstraction),
        bulkMove: container.resolve(BulkMoveAbstraction)
    };
}

const cachedIds = (cache: ListCache<Redirect>) => cache.getItems().map(item => item.id);

describe("BulkDeleteRedirectsByIdsUseCase", () => {
    it("deletes every redirect and reports a failed one in its own item, in the order of the ids", async () => {
        const { bulkDelete, calls, cache } = setup(["r1", "r2", "r3"], ["r2"]);

        const outcome = await bulkDelete.execute({ ids: ["r1", "r2", "r3"] });

        expect(outcome.isOk()).toBe(true);
        expect(calls.map(call => call.variables.id).sort()).toEqual(["r1", "r2", "r3"]);

        const [first, second, third] = outcome.value;
        expect(first.id).toBe("r1");
        expect(first.result.isOk()).toBe(true);
        expect(second.id).toBe("r2");
        expect(second.result.isFail()).toBe(true);
        expect(second.result.error?.code).toBe(notAuthorized.code);
        expect(second.result.error?.message).toBe(notAuthorized.message);
        expect(second.result.error?.data).toEqual(notAuthorized.data);
        expect(third.id).toBe("r3");
        expect(third.result.isOk()).toBe(true);

        // Only the deleted redirects leave the list.
        expect(cachedIds(cache)).toEqual(["r2"]);
    });

    it("has at most 10 redirects in flight", async () => {
        const ids = Array.from({ length: 25 }, (_, index) => `r${index}`);
        const { bulkDelete, calls, maxInFlight } = setup(ids);

        const outcome = await bulkDelete.execute({ ids });

        expect(calls).toHaveLength(25);
        expect(outcome.value.map(item => item.id)).toEqual(ids);
        expect(maxInFlight()).toBe(10);
    });
});

describe("BulkMoveRedirectsByIdsUseCase", () => {
    it("moves every redirect to the folder and reports a failed one in its own item", async () => {
        const { bulkMove, calls, cache } = setup(["r1", "r2"], ["r1"]);

        const outcome = await bulkMove.execute({ ids: ["r1", "r2"], folderId: "folder-2" });

        expect(calls.map(call => call.operation)).toEqual(["moveRedirect", "moveRedirect"]);
        expect(calls.map(call => call.variables)).toEqual([
            { id: "r1", folderId: "folder-2" },
            { id: "r2", folderId: "folder-2" }
        ]);

        const [first, second] = outcome.value;
        expect(first.id).toBe("r1");
        expect(first.result.error?.code).toBe(notAuthorized.code);
        expect(second.id).toBe("r2");
        expect(second.result.isOk()).toBe(true);

        // A moved redirect leaves the current folder's list; the failed one stays.
        expect(cachedIds(cache)).toEqual(["r1"]);
    });
});
