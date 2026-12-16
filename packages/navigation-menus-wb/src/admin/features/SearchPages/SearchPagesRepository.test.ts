import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";
import { SearchPagesGateway } from "./abstractions/index.js";
import { SearchPagesRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { SearchPagesRepository } from "./SearchPagesRepository.js";
import { SearchPagesFeature } from "./feature.js";

interface IFakeGateway extends SearchPagesGateway.Interface {
    execute: ReturnType<typeof vi.fn> & SearchPagesGateway.Interface["execute"];
}

const createFakeGateway = (execute: IFakeGateway["execute"]): IFakeGateway => {
    return { execute };
};

const createRepository = (execute: IFakeGateway["execute"]): RepositoryAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(SearchPagesGateway, createFakeGateway(execute));
    container.register(SearchPagesRepository);
    return container.resolve(RepositoryAbstraction);
};

const page: WbPageOption = {
    entryId: "abc",
    rootEntryId: "abc",
    title: "About",
    path: "/about",
    language: "en",
    isDraft: false,
    languageMismatch: false
};

describe("SearchPagesRepository", () => {
    it("returns the gateway's pages", async () => {
        const execute = vi.fn().mockResolvedValue([page]);

        const result = await createRepository(execute).execute("abo", "en");

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual([page]);
        expect(execute).toHaveBeenCalledWith("abo", "en");
    });

    it("fails with the gateway's code", async () => {
        const execute = vi
            .fn()
            .mockRejectedValue(
                new GatewayError({ code: "SECURITY_NOT_AUTHORIZED", message: "Not authorized!" })
            );

        const result = await createRepository(execute).execute("abo", "en");

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect(result.error.is("SECURITY_NOT_AUTHORIZED")).toBe(true);
        expect(result.error.message).toBe("Not authorized!");
    });
});

describe("SearchPagesUseCase", () => {
    const withResponse = (respond: () => unknown): Container => {
        const container = new Container();
        container.registerInstance(MainGraphQLClient, {
            execute: async () => respond()
        } as unknown as MainGraphQLClient.Interface);
        SearchPagesFeature.register(container);
        return container;
    };

    it("returns the pages", async () => {
        const container = withResponse(() => ({
            navigationMenusWb: {
                searchPages: {
                    data: [
                        {
                            entryId: "abc",
                            rootEntryId: "abc",
                            title: "About",
                            path: "/about",
                            language: "en",
                            isDraft: false,
                            languageMismatch: false
                        }
                    ],
                    error: null
                }
            }
        }));

        const result = await SearchPagesFeature.resolve(container).useCase.execute("abo", "en");

        expect(result.value).toEqual([page]);
    });

    it("fails with the default code when the request throws", async () => {
        const container = withResponse(() => {
            throw new Error("Network down");
        });

        const result = await SearchPagesFeature.resolve(container).useCase.execute("abo", "en");

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
        expect(result.error.message).toBe("Network down");
    });
});
