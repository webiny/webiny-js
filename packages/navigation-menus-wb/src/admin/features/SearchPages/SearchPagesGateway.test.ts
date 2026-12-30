import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { SearchPagesGateway as GatewayAbstraction } from "./abstractions/index.js";
import { SearchPagesGateway } from "./SearchPagesGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: IFakeClient["execute"]): IFakeClient => {
    return { execute };
};

const createGateway = (execute: IFakeClient["execute"]): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, createFakeClient(execute));
    container.register(SearchPagesGateway);
    return container.resolve(GatewayAbstraction);
};

const respond = (data: unknown, error: unknown = null) => ({
    navigationMenusWb: { searchPages: { data, error } }
});

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<GatewayError> => {
    try {
        await gateway.execute("abo", "en");
    } catch (e) {
        if (e instanceof GatewayError) {
            return e;
        }
        throw e;
    }
    throw new Error("Expected the gateway to throw.");
};

describe("SearchPagesGateway", () => {
    it("searches ten pages of the menu language and maps them", async () => {
        const execute = vi.fn().mockResolvedValue(
            respond([
                {
                    entryId: "abc",
                    rootEntryId: "root1",
                    title: "About",
                    path: "/de/about",
                    language: "de",
                    isDraft: true,
                    languageMismatch: true
                },
                {
                    entryId: "xyz",
                    rootEntryId: "xyz",
                    title: "Contact",
                    path: null,
                    language: null,
                    isDraft: false,
                    languageMismatch: false
                }
            ])
        );
        const gateway = createGateway(execute);

        await expect(gateway.execute(" abo ", "en")).resolves.toEqual([
            {
                entryId: "abc",
                rootEntryId: "root1",
                title: "About",
                path: "/de/about",
                language: "de",
                isDraft: true,
                languageMismatch: true
            },
            {
                entryId: "xyz",
                rootEntryId: "xyz",
                title: "Contact",
                path: "",
                language: null,
                isDraft: false,
                languageMismatch: false
            }
        ]);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain(
            "searchPages(search: $search, language: $language, limit: $limit)"
        );
        expect(params.query).toContain("isDraft");
        expect(params.query).toContain("languageMismatch");
        expect(params.variables).toEqual({ search: "abo", language: "en", limit: 10 });
    });

    it("sends no search text for an empty search", async () => {
        const execute = vi.fn().mockResolvedValue(respond([]));
        const gateway = createGateway(execute);

        await expect(gateway.execute("  ", null)).resolves.toEqual([]);

        expect(execute.mock.calls[0][0].variables).toEqual({
            search: null,
            language: null,
            limit: 10
        });
    });

    it("keeps the API error code", async () => {
        const execute = vi
            .fn()
            .mockResolvedValue(
                respond(null, { code: "SECURITY_NOT_AUTHORIZED", message: "Not authorized!" })
            );

        const error = await catchError(createGateway(execute));

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("SECURITY_NOT_AUTHORIZED");
        expect(error.message).toBe("Not authorized!");
    });

    it("throws when the API answers without pages", async () => {
        const execute = vi.fn().mockResolvedValue(respond(null));

        const error = await catchError(createGateway(execute));

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
    });

    it("throws the default code when the request fails", async () => {
        const execute = vi.fn().mockRejectedValue(new Error("Network down"));

        const error = await catchError(createGateway(execute));

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
        expect(error.message).toBe("Network down");
    });
});
