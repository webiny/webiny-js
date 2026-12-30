import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { CmsGraphQLClient } from "@webiny/app-headless-cms/features/graphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsEntryOption } from "~/admin/domain/CmsEntryOption.js";
import { SearchEntriesGateway } from "./abstractions/index.js";
import { SearchEntriesRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { SearchEntriesRepository } from "./SearchEntriesRepository.js";
import { SearchEntriesFeature } from "./feature.js";

interface IFakeGateway extends SearchEntriesGateway.Interface {
    execute: ReturnType<typeof vi.fn> & SearchEntriesGateway.Interface["execute"];
}

const createRepository = (execute: ReturnType<typeof vi.fn>): RepositoryAbstraction.Interface => {
    const container = new Container();
    const gateway = { execute } as IFakeGateway;
    container.registerInstance(SearchEntriesGateway, gateway);
    container.register(SearchEntriesRepository);
    return container.resolve(RepositoryAbstraction);
};

const entry: CmsEntryOption = {
    entryId: "abc",
    title: "About",
    published: true,
    publishedTitle: "About"
};

describe("SearchEntriesRepository", () => {
    it("returns the gateway's entries", async () => {
        const execute = vi.fn().mockResolvedValue([entry]);

        const result = await createRepository(execute).execute("article", "abo");

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual([entry]);
        expect(execute).toHaveBeenCalledWith("article", "abo");
    });

    it("fails with the gateway's code", async () => {
        const execute = vi
            .fn()
            .mockRejectedValue(
                new GatewayError({ code: "SECURITY_NOT_AUTHORIZED", message: "Not authorized!" })
            );

        const result = await createRepository(execute).execute("article", "abo");

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect(result.error.is("SECURITY_NOT_AUTHORIZED")).toBe(true);
        expect(result.error.message).toBe("Not authorized!");
    });
});

describe("SearchEntriesUseCase", () => {
    const withResponse = (respond: () => unknown): Container => {
        const container = new Container();
        container.registerInstance(CmsGraphQLClient, {
            execute: async () => respond()
        } as unknown as CmsGraphQLClient.Interface);
        SearchEntriesFeature.register(container);
        return container;
    };

    it("returns the entries", async () => {
        const container = withResponse(() => ({
            searchContentEntries: {
                data: [
                    {
                        entryId: "abc",
                        title: "About",
                        published: { entryId: "abc", title: "About" }
                    }
                ],
                error: null
            }
        }));

        const result = await SearchEntriesFeature.resolve(container).useCase.execute(
            "article",
            "abo"
        );

        expect(result.value).toEqual([entry]);
    });

    it("fails with the default code when the request throws", async () => {
        const container = withResponse(() => {
            throw new Error("Network down");
        });

        const result = await SearchEntriesFeature.resolve(container).useCase.execute(
            "article",
            "abo"
        );

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
        expect(result.error.message).toBe("Network down");
    });
});
