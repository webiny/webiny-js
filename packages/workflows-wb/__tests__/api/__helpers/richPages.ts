import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import type { WbPage } from "@webiny/api-website-builder/domain/page/abstractions.js";
import { CreatePageUseCase } from "@webiny/api-website-builder/features/pages/CreatePage/index.js";
import { expectOk } from "./pages.js";

export const RICH_PROPERTIES = {
    title: "Home",
    language: "en",
    snippet: "Welcome to Acme.",
    tags: ["news", "launch"],
    image: { id: "img-1", name: "hero.png", src: "https://files.example.com/hero.png" },
    seo: {
        title: "Home | Acme",
        description: "The home page.",
        metaTags: [{ name: "robots", content: "all" }],
        canonicalUrl: "/home",
        noIndex: false,
        noFollow: false,
        structuredSchema: "{}"
    },
    social: {
        title: "Acme on social",
        description: "Share me.",
        metaTags: [{ property: "og:type", content: "website" }]
    }
};

let pathCounter = 0;

export const createRichPage = async (
    context: CmsContext,
    overrides: Record<string, unknown> = {}
): Promise<WbPage> => {
    pathCounter++;
    return expectOk(
        await context.container.resolve(CreatePageUseCase).execute({
            properties: {
                ...RICH_PROPERTIES,
                path: `/rich-page-${pathCounter}`,
                ...overrides
            },
            metadata: { notes: "Draft." },
            bindings: { text1: { inputs: { text: { static: "Hello" } } } },
            elements: {
                root: { type: "Webiny/Element", id: "root", component: { name: "Webiny/Box" } },
                text1: {
                    type: "Webiny/Element",
                    id: "text1",
                    component: { name: "Webiny/Text" },
                    parent: { id: "root", slot: "children" }
                },
                text2: {
                    type: "Webiny/Element",
                    id: "text2",
                    component: { name: "Webiny/Text" },
                    parent: { id: "root", slot: "children" }
                }
            },
            location: { folderId: "root" }
        })
    );
};
