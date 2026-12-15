import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";
import { GetPagesByEntryIdsGateway } from "./abstractions/index.js";
import { GetPagesByEntryIdsRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { GetPagesByEntryIdsRepository } from "./GetPagesByEntryIdsRepository.js";
import { GetPagesByEntryIdsFeature } from "./feature.js";

interface IFakeGateway extends GetPagesByEntryIdsGateway.Interface {
    execute: ReturnType<typeof vi.fn> & GetPagesByEntryIdsGateway.Interface["execute"];
}

const createFakeGateway = (execute: IFakeGateway["execute"]): IFakeGateway => {
    return { execute };
};

const createRepository = (execute: IFakeGateway["execute"]): RepositoryAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(GetPagesByEntryIdsGateway, createFakeGateway(execute));
    container.register(GetPagesByEntryIdsRepository);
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

describe("GetPagesByEntryIdsRepository", () => {
    it("returns the gateway's pages", async () => {
        const execute = vi.fn().mockResolvedValue([page]);

        const result = await createRepository(execute).execute(["abc"], "en");

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual([page]);
        expect(execute).toHaveBeenCalledWith(["abc"], "en");
    });

    it("fails with the gateway's code", async () => {
        const execute = vi
            .fn()
            .mockRejectedValue(
                new GatewayError({ code: "SECURITY_NOT_AUTHORIZED", message: "Not authorized!" })
            );

        const result = await createRepository(execute).execute(["abc"], "en");

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect(result.error.is("SECURITY_NOT_AUTHORIZED")).toBe(true);
        expect(result.error.message).toBe("Not authorized!");
    });
});

describe("GetPagesByEntryIdsUseCase", () => {
    const withResponse = (respond: () => unknown): Container => {
        const container = new Container();
        container.registerInstance(MainGraphQLClient, {
            execute: async () => respond()
        } as unknown as MainGraphQLClient.Interface);
        GetPagesByEntryIdsFeature.register(container);
        return container;
    };

    it("returns the pages", async () => {
        const container = withResponse(() => ({
            navigationMenusWb: {
                getPagesByEntryIds: {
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

        const result = await GetPagesByEntryIdsFeature.resolve(container).useCase.execute(
            ["abc"],
            "en"
        );

        expect(result.value).toEqual([page]);
    });

    it("fails with the default code when the request throws", async () => {
        const container = withResponse(() => {
            throw new Error("Network down");
        });

        const result = await GetPagesByEntryIdsFeature.resolve(container).useCase.execute(
            ["abc"],
            "en"
        );

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
        expect(result.error.message).toBe("Network down");
    });
});
