import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Webiny } from "~/index.js";
import { ApiError } from "~/index.js";
import { ValidationError } from "~/index.js";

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
    it("returns the flat node list as the API returns it, with parentId, in order", async () => {
        const nodes = [node("a", null), node("a1", "a"), node("a1x", "a1"), node("b", null)];
        const { sdk, calls } = createSdk(respond(nodes));

        const result = await sdk.navigationMenus.getNavigationMenu({
            slug: "main",
            language: "en"
        });

        expect(result.isOk()).toBe(true);
        const menu = result.value!;
        expect(menu.slug).toBe("main");
        expect(menu.language).toBe("en");
        expect(menu.nodes).toEqual(nodes.map(n => ({ ...n, extensions: {} })));
        expect(menu.nodes.map(n => [n.id, n.parentId])).toEqual([
            ["a", null],
            ["a1", "a"],
            ["a1x", "a1"],
            ["b", null]
        ]);
        expect(calls).toHaveLength(1);
        expect(calls[0].variables).toEqual({ slug: "main", language: "en" });
    });

    it("nests the flat node list by parentId in the tree method, keeping order", async () => {
        const { sdk, calls } = createSdk(
            respond([node("a", null), node("a1", "a"), node("a1x", "a1"), node("b", null)])
        );

        const result = await sdk.navigationMenus.getNavigationMenuTree({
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
        expect("parentId" in menu.nodes[0]).toBe(false);
        expect(calls).toHaveLength(1);
        expect(calls[0].variables).toEqual({ slug: "main", language: "en" });
    });

    it("keeps multiple roots in the tree method", async () => {
        const { sdk } = createSdk(respond([node("a", null), node("b", null), node("c", null)]));

        const result = await sdk.navigationMenus.getNavigationMenuTree({ slug: "main" });

        expect(result.value!.nodes.map(n => n.id)).toEqual(["a", "b", "c"]);
    });

    it("types extensions through the generic on both methods", async () => {
        interface IconExtensions {
            icon: string;
        }
        const withIcon = { ...node("a", null), extensions: { icon: "home" } };
        const flat = createSdk(respond([withIcon]));
        const tree = createSdk(respond([withIcon]));

        const flatResult = await flat.sdk.navigationMenus.getNavigationMenu<IconExtensions>({
            slug: "main",
            extensionFields: ["icon"]
        });
        const treeResult = await tree.sdk.navigationMenus.getNavigationMenuTree<IconExtensions>({
            slug: "main",
            extensionFields: ["icon"]
        });

        const flatIcon: string = flatResult.value!.nodes[0].extensions.icon;
        const treeIcon: string = treeResult.value!.nodes[0].extensions.icon;
        expect(flatIcon).toBe("home");
        expect(treeIcon).toBe("home");
    });

    it("sets an empty extensions object on every node when none are returned", async () => {
        const nodes = [node("a", null), node("a1", "a")];
        const flat = createSdk(respond(nodes));
        const tree = createSdk(respond(nodes));

        const flatResult = await flat.sdk.navigationMenus.getNavigationMenu({ slug: "main" });
        const treeResult = await tree.sdk.navigationMenus.getNavigationMenuTree({ slug: "main" });

        expect(flatResult.value!.nodes.map(n => n.extensions)).toEqual([{}, {}]);
        expect(treeResult.value!.nodes[0].extensions).toEqual({});
        expect(treeResult.value!.nodes[0].children[0].extensions).toEqual({});
    });

    it("ignores a node whose id was already seen in the tree method", async () => {
        const repeated = { ...node("a", "b"), title: "second" };
        const { sdk } = createSdk(respond([node("a", null), node("b", null), repeated]));

        const result = await sdk.navigationMenus.getNavigationMenuTree({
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
        expect(result.error).toMatchObject({ data: { code: "NavigationMenus/Menu/NotFound" } });

        const treeResult = await sdk.navigationMenus.getNavigationMenuTree({ slug: "nope" });
        expect(treeResult.error).toBeInstanceOf(ApiError);
        expect(treeResult.error).toMatchObject({ data: { code: "NavigationMenus/Menu/NotFound" } });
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
