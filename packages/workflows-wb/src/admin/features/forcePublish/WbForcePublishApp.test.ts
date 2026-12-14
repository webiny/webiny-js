// @vitest-environment jsdom
import React from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { render } from "@testing-library/react";
import { Container } from "@webiny/di";
import { ForcePublishApp } from "@webiny/workflows/admin/settings/apps/abstractions.js";
import { WbForcePublishFeature } from "./feature.js";

const createApp = (): ForcePublishApp.Interface => {
    const container = new Container();
    WbForcePublishFeature.register(container);
    return container.resolve(ForcePublishApp);
};

describe("WbForcePublishApp", () => {
    it("wb: id 'wb', label 'Website Builder', shows all pages, never writes the value", () => {
        const app = createApp();
        const onChange = vi.fn();

        const view = render(React.createElement(app.TargetsRenderer, { value: ["*"], onChange }));

        expect(app.id).toBe("wb");
        expect(app.label).toBe("Website Builder");
        expect(view.container.textContent).toBe("All pages.");
        expect(onChange).not.toHaveBeenCalled();
    });

    it("leaves any other value alone on mount", () => {
        const app = createApp();
        const onChange = vi.fn();

        render(React.createElement(app.TargetsRenderer, { value: [], onChange }));

        expect(onChange).not.toHaveBeenCalled();
    });

    it("registers only the WB app under the shared token", () => {
        const container = new Container();
        WbForcePublishFeature.register(container);

        const apps = container.resolveAll(ForcePublishApp);

        expect(apps).toHaveLength(1);
        expect(apps[0].id).toBe("wb");
    });
});
