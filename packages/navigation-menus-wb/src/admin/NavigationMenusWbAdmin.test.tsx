// @vitest-environment jsdom
import React from "react";
import { describe, it, expect } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { CompositionProvider } from "@webiny/app";
import { NavigationMenusWithConfig } from "@webiny/navigation-menus/admin/config/NavigationMenusConfig.js";
import { useNavigationMenusConfig } from "@webiny/navigation-menus/admin/config/useNavigationMenusConfig.js";
import type { NavigationMenusConfigData } from "@webiny/navigation-menus/admin/config/types.js";
import type { NavigationMenuNode } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import { NavigationMenusWbAdmin } from "./NavigationMenusWbAdmin.js";

interface ProbeProps {
    onConfig: (config: NavigationMenusConfigData) => void;
}

const Probe = ({ onConfig }: ProbeProps) => {
    onConfig(useNavigationMenusConfig());
    return null;
};

const readConfig = async (): Promise<NavigationMenusConfigData> => {
    let result: NavigationMenusConfigData | undefined;
    render(
        <CompositionProvider>
            <NavigationMenusWbAdmin />
            <NavigationMenusWithConfig>
                <Probe onConfig={config => (result = config)} />
            </NavigationMenusWithConfig>
        </CompositionProvider>
    );
    await waitFor(() => expect(result?.nodeTypes.length).toBeGreaterThan(0));
    return result!;
};

const createNode = (patch: Partial<NavigationMenuNode>): NavigationMenuNode => ({
    id: "n1",
    type: "wbPage",
    data: {},
    extensions: {},
    children: [],
    ...patch
});

describe("NavigationMenusWbAdmin", () => {
    it("registers wbPage and wbPageList", async () => {
        const config = await readConfig();
        expect(config.nodeTypes.map(n => n.type)).toEqual(["wbPage", "wbPageList"]);
        const [page, list] = config.nodeTypes;
        expect(page.titleFallbackTag).toBe("Uses page title");
        expect(page.linkless).toBe(false);
        expect(list.placementLabel).toBe("Show pages");
        expect(list.itemNoun).toBe("pages");
        expect(list.defaultData?.()).toEqual({ sort: ["publishedOn_DESC"], limit: 10 });
    });

    it("never requires a page title, requires a list title only as children", async () => {
        const [page, list] = (await readConfig()).nodeTypes;
        expect(page.titleRequired?.(createNode({}))).toBe(false);
        expect(list.titleRequired?.(createNode({ type: "wbPageList" }))).toBe(true);
        expect(
            list.titleRequired?.(createNode({ type: "wbPageList", expandPlacement: "children" }))
        ).toBe(true);
        expect(
            list.titleRequired?.(createNode({ type: "wbPageList", expandPlacement: "inline" }))
        ).toBe(false);
    });

    it("describes the title", async () => {
        const [page, list] = (await readConfig()).nodeTypes;
        expect(page.titleDescription?.(createNode({}))).toBe(
            "Empty, so it shows the page's title. Type to use a different one in this menu."
        );
        expect(page.titleDescription?.(createNode({ title: "About" }))).toBeUndefined();
        expect(list.titleDescription?.(createNode({ type: "wbPageList" }))).toBe(
            "Shown only when pages appear as children."
        );
        expect(
            list.titleDescription?.(createNode({ type: "wbPageList", expandPlacement: "inline" }))
        ).toBeUndefined();
    });
});
