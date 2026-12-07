import { describe, expect, it, vi } from "vitest";
import { Webiny, ApiError, ValidationError } from "~/index.js";

interface Call {
    query: string;
    variables: Record<string, unknown>;
}

const createSdk = (responseData: unknown) => {
    const calls: Call[] = [];
    const fetchFn = vi.fn(async (_url: string, options: RequestInit) => {
        const body = JSON.parse(String(options.body));
        calls.push({ query: body.query, variables: body.variables });
        return new Response(JSON.stringify({ data: responseData }), {
            status: 200,
            headers: { "Content-Type": "application/json" }
        });
    });
    const sdk = new Webiny({
        endpoint: "https://api.example.com",
        token: "token-1",
        tenant: "root",
        fetch: fetchFn as unknown as typeof fetch
    });
    return { sdk, calls };
};

const node = (id: string, parentId: string | null) => ({
    id,
    parentId,
    type: "link",
    title: id,
    url: `/${id}`,
    path: `/${id}`,
    openIn: "self",
    generated: false
});

const respond = (nodes: unknown[]) => ({
    navigationMenus: {
        getNavigationMenu: { data: { slug: "main", language: "en", nodes }, error: null }
    }
});

describe("navigationMenus SDK", () => {
    it("nests the flat node list by parentId, keeping order", async () => {
        const { sdk, calls } = createSdk(
            respond([node("a", null), node("a1", "a"), node("a1x", "a1"), node("b", null)])
        );

        const result = await sdk.navigationMenus.getNavigationMenu({
            slug: "main",
            language: "en"
        });

        expect(result.isOk()).toBe(true);
        const menu = result.value!;
        expect(menu.slug).toBe("main");
        expect(menu.language).toBe("en");
        expect(menu.nodes.map(n => n.id)).toEqual(["a", "b"]);
        expect(menu.nodes[0].children.map(n => n.id)).toEqual(["a1"]);
        expect(menu.nodes[0].children[0].children.map(n => n.id)).toEqual(["a1x"]);
        expect(menu.nodes[1].children).toEqual([]);
        expect(calls).toHaveLength(1);
        expect(calls[0].variables).toEqual({ slug: "main", language: "en" });
    });

    it("ignores a node whose id was already seen", async () => {
        const repeated = { ...node("a", "b"), title: "second" };
        const { sdk } = createSdk(respond([node("a", null), node("b", null), repeated]));

        const result = await sdk.navigationMenus.getNavigationMenu({
            slug: "main",
            language: "en"
        });

        expect(result.isOk()).toBe(true);
        const menu = result.value!;
        expect(menu.nodes.map(n => [n.id, n.title])).toEqual([
            ["a", "a"],
            ["b", "b"]
        ]);
        expect(menu.nodes[1].children).toEqual([]);
    });

    it("selects extensions only when extensionFields is given", async () => {
        const withFields = createSdk(respond([]));
        await withFields.sdk.navigationMenus.getNavigationMenu({
            slug: "main",
            extensionFields: ["icon"]
        });
        expect(withFields.calls[0].query.replace(/\s+/g, " ")).toContain("extensions { icon }");

        const without = createSdk(respond([]));
        await without.sdk.navigationMenus.getNavigationMenu({ slug: "main" });
        expect(without.calls[0].query).not.toContain("extensions");
    });

    it("returns an ApiError with the code of an error response", async () => {
        const { sdk } = createSdk({
            navigationMenus: {
                getNavigationMenu: {
                    data: null,
                    error: { message: "Not found.", code: "NavigationMenus/Menu/NotFound" }
                }
            }
        });

        const result = await sdk.navigationMenus.getNavigationMenu({ slug: "nope" });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(ApiError);
        expect((result.error as ApiError).data?.code).toBe("NavigationMenus/Menu/NotFound");
    });

    it("rejects an invalid extension field name without a request", async () => {
        const { sdk, calls } = createSdk(respond([]));

        const result = await sdk.navigationMenus.getNavigationMenu({
            slug: "main",
            extensionFields: ["bad name"]
        });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(ValidationError);
        expect(calls).toHaveLength(0);
    });
});
