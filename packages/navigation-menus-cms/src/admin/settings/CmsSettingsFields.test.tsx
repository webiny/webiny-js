// @vitest-environment jsdom
import React from "react";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { render } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { CompositionProvider } from "@webiny/app";
import { NavigationMenusWithConfig } from "@webiny/navigation-menus/admin/config/NavigationMenusConfig.js";
import { useNavigationMenusConfig } from "@webiny/navigation-menus/admin/config/useNavigationMenusConfig.js";
import type { NavigationMenusConfigData } from "@webiny/navigation-menus/admin/config/types.js";
import { UrlTemplateSettingInput } from "@webiny/navigation-menus/admin/settingsFields/UrlTemplateSettingInput.js";
import { CmsSettingsFields } from "./CmsSettingsFields.js";

describe("CmsSettingsFields", () => {
    it("registers the four URL template keys with the template input, context and ranking", async () => {
        let result: NavigationMenusConfigData | undefined;
        const Probe = () => {
            result = useNavigationMenusConfig();
            return null;
        };
        render(
            <CompositionProvider>
                <CmsSettingsFields />
                <NavigationMenusWithConfig>
                    <Probe />
                </NavigationMenusWithConfig>
            </CompositionProvider>
        );
        await waitFor(() => expect(result?.settingsFields.length).toBe(4));
        const fields = result!.settingsFields;
        expect(fields.map(f => f.key)).toEqual([
            "cms.entryUrlTemplate",
            "cms.modelUrlTemplate",
            "cms.models.*.entryUrlTemplate",
            "cms.models.*.modelUrlTemplate"
        ]);
        for (const field of fields) {
            expect(field.input).toBe(UrlTemplateSettingInput);
        }
        expect(fields.map(f => f.columns)).toEqual(["half", "half", "half", "half"]);
        const perModel = fields[2];
        const input = {
            settingKey: "cms.models.article.entryUrlTemplate",
            level: "language" as const,
            language: "de",
            node: null
        };
        expect(perModel.previewContext?.(input)).toEqual({ modelId: "article", language: "de" });
        expect(perModel.cascadeKeys?.(input)).toEqual([
            "cms.models.article.entryUrlTemplate",
            "cms.entryUrlTemplate"
        ]);
        expect(
            fields[0].previewContext?.({ ...input, settingKey: "cms.entryUrlTemplate" })
        ).toBeNull();
    });
});
