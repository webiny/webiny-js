// @vitest-environment jsdom
import React from "react";
import { describe, it, expect } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { CompositionProvider } from "@webiny/app";
import { NavigationMenusConfig, NavigationMenusWithConfig } from "./NavigationMenusConfig.js";
import { useNavigationMenusConfig } from "./useNavigationMenusConfig.js";
import type { NavigationMenusConfigData } from "./types.js";

interface ProbeProps {
    onConfig: (config: NavigationMenusConfigData) => void;
}

const Probe = ({ onConfig }: ProbeProps) => {
    onConfig(useNavigationMenusConfig());
    return null;
};

const renderConfig = async (children?: React.ReactNode): Promise<NavigationMenusConfigData> => {
    let result: NavigationMenusConfigData | undefined;
    render(
        <CompositionProvider>
            {children}
            <NavigationMenusWithConfig>
                <Probe onConfig={config => (result = config)} />
            </NavigationMenusWithConfig>
        </CompositionProvider>
    );
    await waitFor(() => expect(result).toBeDefined());
    return result!;
};

describe("NavigationMenusConfig", () => {
    it("returns empty arrays without any config", () => {
        // WithConfig renders its children only after the first registration flushed, so
        // "no config" is the hook read outside of it (default, empty context).
        let result: NavigationMenusConfigData | undefined;
        render(<Probe onConfig={config => (result = config)} />);
        expect(result?.nodeTypes).toEqual([]);
        expect(result?.settingsFields).toEqual([]);
    });

    it("registers node types in order and settings fields", async () => {
        const config = await renderConfig(
            <NavigationMenusConfig>
                <NavigationMenusConfig.NodeType type="group" description="No link." />
                <NavigationMenusConfig.NodeType type="external" />
                <NavigationMenusConfig.SettingsField settingKey="cms.models.*.entryUrlTemplate" />
            </NavigationMenusConfig>
        );
        expect(config.nodeTypes.map(n => n.type)).toEqual(["group", "external"]);
        expect(config.nodeTypes[0].description).toBe("No link.");
        expect(config.settingsFields).toEqual([{ key: "cms.models.*.entryUrlTemplate" }]);
    });

    it("removes a node type with a second Config", async () => {
        const config = await renderConfig(
            <>
                <NavigationMenusConfig>
                    <NavigationMenusConfig.NodeType type="group" />
                    <NavigationMenusConfig.NodeType type="external" />
                </NavigationMenusConfig>
                <NavigationMenusConfig>
                    <NavigationMenusConfig.NodeType type="external" remove />
                </NavigationMenusConfig>
            </>
        );
        expect(config.nodeTypes.map(n => n.type)).toEqual(["group"]);
    });

    it("places a node type after another", async () => {
        const config = await renderConfig(
            <>
                <NavigationMenusConfig>
                    <NavigationMenusConfig.NodeType type="group" />
                    <NavigationMenusConfig.NodeType type="external" />
                </NavigationMenusConfig>
                <NavigationMenusConfig>
                    <NavigationMenusConfig.NodeType type="page" after="group" />
                </NavigationMenusConfig>
            </>
        );
        expect(config.nodeTypes.map(n => n.type)).toEqual(["group", "page", "external"]);
    });

    it("places a node type before another", async () => {
        const config = await renderConfig(
            <>
                <NavigationMenusConfig>
                    <NavigationMenusConfig.NodeType type="group" />
                </NavigationMenusConfig>
                <NavigationMenusConfig>
                    <NavigationMenusConfig.NodeType type="page" before="group" />
                </NavigationMenusConfig>
            </>
        );
        expect(config.nodeTypes.map(n => n.type)).toEqual(["page", "group"]);
    });
});
