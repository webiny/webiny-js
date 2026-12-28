import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { CmsGraphQLClient } from "@webiny/app-headless-cms/features/graphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { SearchEntriesGateway as GatewayAbstraction } from "./abstractions/index.js";
import { SearchEntriesGateway } from "./SearchEntriesGateway.js";

interface IFakeClient extends CmsGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & CmsGraphQLClient.Interface["execute"];
}

const createGateway = (execute: ReturnType<typeof vi.fn>): GatewayAbstraction.Interface => {
    const container = new Container();
    const client = { execute } as IFakeClient;
    container.registerInstance(CmsGraphQLClient, client);
    container.register(SearchEntriesGateway);
    return container.resolve(GatewayAbstraction);
};

const respond = (data: unknown, error: unknown = null) => ({
    searchContentEntries: { data, error }
});

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<unknown> => {
    try {
        await gateway.execute("article", "abo");
    } catch (e) {
        return e;
    }
    return undefined;
};

describe("SearchEntriesGateway", () => {
    it("searches ten entries of the model and maps them, the entry id from entryId and never the revision id", async () => {
        const execute = vi.fn().mockResolvedValue(
            respond([
                {
                    id: "abc#0002",
                    entryId: "abc",
                    title: "About draft",
                    published: { id: "abc#0001", entryId: "abc", title: "About" }
                },
                {
                    id: "xyz#0001",
                    entryId: "xyz",
                    title: "Contact",
                    published: null
                },
                null
            ])
        );
        const gateway = createGateway(execute);

        await expect(gateway.execute("article", " abo ")).resolves.toEqual([
            { entryId: "abc", title: "About draft", published: true, publishedTitle: "About" },
            { entryId: "xyz", title: "Contact", published: false, publishedTitle: null }
        ]);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain(
            "searchContentEntries(modelIds: $modelIds, query: $query, limit: $limit)"
        );
        expect(params.query).toMatch(/published\s*\{\s*entryId\s*title\s*\}/);
        expect(params.variables).toEqual({ modelIds: ["article"], query: "abo", limit: 10 });
    });

    it("sends no query text for an empty search", async () => {
        const execute = vi.fn().mockResolvedValue(respond([]));
        const gateway = createGateway(execute);

        await expect(gateway.execute("article", "  ")).resolves.toEqual([]);

        expect(execute.mock.calls[0][0].variables).toEqual({
            modelIds: ["article"],
            query: null,
            limit: 10
        });
    });

    it("keeps the API error code", async () => {
        const execute = vi
            .fn()
            .mockResolvedValue(
                respond(null, { code: "SECURITY_NOT_AUTHORIZED", message: "Not authorized!" })
            );

        const caught = await catchError(createGateway(execute));
        const error = caught as GatewayError;

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("SECURITY_NOT_AUTHORIZED");
        expect(error.message).toBe("Not authorized!");
    });

    it("throws when the API answers without entries", async () => {
        const execute = vi.fn().mockResolvedValue(respond(null));

        const caught = await catchError(createGateway(execute));
        const error = caught as GatewayError;

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
    });

    it("throws the default code when the request fails", async () => {
        const execute = vi.fn().mockRejectedValue(new Error("Network down"));

        const caught = await catchError(createGateway(execute));
        const error = caught as GatewayError;

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
        expect(error.message).toBe("Network down");
    });
});
