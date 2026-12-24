// @vitest-environment jsdom
import React from "react";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { render } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { CompositionProvider } from "@webiny/app";
import { NavigationMenusConfig } from "./NavigationMenusConfig.js";
import { NavigationMenusWithConfig } from "./NavigationMenusConfig.js";
import { useNavigationMenusConfig } from "./useNavigationMenusConfig.js";
import type { NavigationMenusConfigData } from "./types.js";
import { CoreNodeTypes } from "~/admin/nodeTypes/CoreNodeTypes.js";
import { ExternalNodeForm } from "~/admin/nodeTypes/ExternalNodeForm.js";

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
        /*
         * WithConfig renders its children only after the first registration flushed, so
         * "no config" is the hook read outside of it (default, empty context).
         */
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

    it("passes input, emptyValue, previewContext and cascadeKeys through", async () => {
        const Input = () => null;
        const previewContext = () => ({ a: 1 });
        const cascadeKeys = () => ["x", "y"];
        const config = await renderConfig(
            <NavigationMenusConfig>
                <NavigationMenusConfig.SettingsField
                    settingKey="field"
                    input={Input}
                    emptyValue="leave"
                    previewContext={previewContext}
                    cascadeKeys={cascadeKeys}
                />
            </NavigationMenusConfig>
        );
        expect(config.settingsFields).toEqual([
            { key: "field", input: Input, emptyValue: "leave", previewContext, cascadeKeys }
        ]);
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

    it("removes a settings field with a second Config", async () => {
        const config = await renderConfig(
            <>
                <NavigationMenusConfig>
                    <NavigationMenusConfig.SettingsField settingKey="a.*.b" />
                    <NavigationMenusConfig.SettingsField settingKey="c" />
                </NavigationMenusConfig>
                <NavigationMenusConfig>
                    <NavigationMenusConfig.SettingsField settingKey="a.*.b" remove />
                </NavigationMenusConfig>
            </>
        );
        expect(config.settingsFields).toEqual([{ key: "c" }]);
    });

    it("passes the icon through to the config", async () => {
        const icon = <svg data-testid="icon" />;
        const config = await renderConfig(
            <NavigationMenusConfig>
                <NavigationMenusConfig.NodeType type="group" icon={icon} />
            </NavigationMenusConfig>
        );
        expect(config.nodeTypes[0].icon).toEqual(icon);
    });

    it("passes form, titleRequired, linkless and defaultData through", async () => {
        const Form = () => null;
        const titleRequired = () => true;
        const defaultData = () => ({ a: 1 });
        const config = await renderConfig(
            <NavigationMenusConfig>
                <NavigationMenusConfig.NodeType
                    type="custom"
                    form={Form}
                    titleRequired={titleRequired}
                    linkless
                    defaultData={defaultData}
                />
            </NavigationMenusConfig>
        );
        expect(config.nodeTypes[0].form).toBe(Form);
        expect(config.nodeTypes[0].titleRequired).toBe(titleRequired);
        expect(config.nodeTypes[0].linkless).toBe(true);
        expect(config.nodeTypes[0].defaultData?.()).toEqual({ a: 1 });
    });

    it("passes placementLabel, titleDescription, titleFallbackTag, itemNoun and fieldLabels through", async () => {
        const titleDescription = () => "Shown only when pages appear as children.";
        const config = await renderConfig(
            <NavigationMenusConfig>
                <NavigationMenusConfig.NodeType
                    type="pageList"
                    placementLabel="Show pages"
                    titleDescription={titleDescription}
                    titleFallbackTag="Uses page title"
                    itemNoun="pages"
                    fieldLabels={["Folder", "Limit"]}
                />
            </NavigationMenusConfig>
        );
        expect(config.nodeTypes[0].placementLabel).toBe("Show pages");
        expect(config.nodeTypes[0].titleDescription).toBe(titleDescription);
        expect(config.nodeTypes[0].titleFallbackTag).toBe("Uses page title");
        expect(config.nodeTypes[0].itemNoun).toBe("pages");
        expect(config.nodeTypes[0].fieldLabels).toEqual(["Folder", "Limit"]);
    });

    it("registers the core group and external node types", async () => {
        const config = await renderConfig(<CoreNodeTypes />);
        const [group, external] = config.nodeTypes;
        expect(config.nodeTypes.map(n => n.type)).toEqual(["group", "external"]);
        expect(group.linkless).toBe(true);
        expect(group.form).toBeUndefined();
        expect(external.form).toBe(ExternalNodeForm);
        expect(external.defaultData?.()).toEqual({ url: "" });
        expect(group.fieldLabels).toBeUndefined();
        expect(external.fieldLabels).toEqual(["URL"]);
    });
});
