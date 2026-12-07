import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { SearchPagesGateway as GatewayAbstraction } from "./abstractions.js";
import { SearchPagesGateway } from "./SearchPagesGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createGateway = (execute: ReturnType<typeof vi.fn>): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, { execute } as IFakeClient);
    container.register(SearchPagesGateway);
    return container.resolve(GatewayAbstraction);
};

const respond = (data: unknown, error: unknown = null) => ({
    websiteBuilder: { listPages: { data, error } }
});

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<unknown> => {
    try {
        await gateway.execute("abo");
    } catch (e) {
        return e;
    }
    return undefined;
};

describe("SearchPagesGateway", () => {
    it("searches ten pages and maps them, the page id from entryId and never the revision id", async () => {
        const execute = vi.fn().mockResolvedValue(
            respond([
                {
                    id: "abc#0002",
                    entryId: "abc",
                    live: null,
                    properties: {
                        title: "About",
                        path: "/de/about",
                        language: "de",
                        sourcePage: "root1"
                    }
                },
                {
                    id: "xyz#0001",
                    entryId: "xyz",
                    live: { version: 1 },
                    properties: { title: "Contact", path: "/contact" }
                },
                null
            ])
        );
        const gateway = createGateway(execute);

        await expect(gateway.execute(" abo ")).resolves.toEqual([
            {
                entryId: "abc",
                rootEntryId: "root1",
                title: "About",
                path: "/de/about",
                language: "de",
                live: false
            },
            {
                entryId: "xyz",
                rootEntryId: "xyz",
                title: "Contact",
                path: "/contact",
                language: null,
                live: true
            }
        ]);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("listPages(search: $search, limit: $limit)");
        expect(params.query).toMatch(/live\s*\{\s*version\s*\}/);
        expect(params.query).toContain("entryId");
        expect(params.variables).toEqual({ search: "abo", limit: 10 });
    });

    it("sends no search text for an empty search", async () => {
        const execute = vi.fn().mockResolvedValue(respond([]));
        const gateway = createGateway(execute);

        await expect(gateway.execute("  ")).resolves.toEqual([]);

        expect(execute.mock.calls[0][0].variables).toEqual({ search: null, limit: 10 });
    });

    it("keeps the API error code", async () => {
        const execute = vi
            .fn()
            .mockResolvedValue(
                respond(null, { code: "SECURITY_NOT_AUTHORIZED", message: "Not authorized!" })
            );

        const error = (await catchError(createGateway(execute))) as GatewayError;

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("SECURITY_NOT_AUTHORIZED");
        expect(error.message).toBe("Not authorized!");
    });

    it("throws when the API answers without pages", async () => {
        const execute = vi.fn().mockResolvedValue(respond(null));

        const error = (await catchError(createGateway(execute))) as GatewayError;

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
    });

    it("throws the default code when the request fails", async () => {
        const execute = vi.fn().mockRejectedValue(new Error("Network down"));

        const error = (await catchError(createGateway(execute))) as GatewayError;

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
        expect(error.message).toBe("Network down");
    });
});
