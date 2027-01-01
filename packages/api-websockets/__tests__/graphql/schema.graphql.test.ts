import { describe, it, expect } from "vitest";
import { useGraphQLHandler } from "~tests/helpers/useGraphQLHandler";

describe("schema graphql", () => {
    it("should have websockets schema", async () => {
        const { introspect } = useGraphQLHandler();
        const [schema] = await introspect();

        const types: string[] = [
            "WebsocketsIdentity",
            "WebsocketsConnection",
            "WebsocketsError",
            "WebsocketsListConnectionsResponse",
            "WebsocketsListConnectionsWhereInput",
            "WebsocketsQuery",
            "WebsocketsDisconnectResponse",
            "WebsocketsMutation"
        ];

        for (const type of types) {
            expect(schema.data.__schema.types.some((t: any) => t.name === type)).toBeTruthy();
        }

        expect.assertions(types.length);
    });

    it("should expose only the id of a connection's user", async () => {
        const { introspect } = useGraphQLHandler();
        const [schema] = await introspect();

        const identity = schema.data.__schema.types.find(
            (type: any) => type.name === "WebsocketsIdentity"
        );

        expect(identity.fields.map((field: any) => field.name)).toEqual(["id"]);
    });
});
