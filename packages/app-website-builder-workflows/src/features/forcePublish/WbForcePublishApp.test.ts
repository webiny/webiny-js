import React from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { render } from "@testing-library/react";
import { Container } from "@webiny/di";
import { ForcePublishApp } from "@webiny/app-workflows/settings/apps/abstractions.js";
import { WbForcePublishFeature } from "./feature.js";

const createApp = (): ForcePublishApp.Interface => {
    const container = new Container();
    WbForcePublishFeature.register(container);
    return container.resolve(ForcePublishApp);
};

describe("WbForcePublishApp", () => {
    it("wb: id 'wb', label 'Website Builder', no picker, writes ['page'], describes it as 'Pages'", () => {
        const app = createApp();
        const onChange = vi.fn();

        const view = render(React.createElement(app.TargetsRenderer, { value: [], onChange }));

        expect(app.id).toBe("wb");
        expect(app.label).toBe("Website Builder");
        expect(view.container.innerHTML).toBe("");
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith(["page"]);
        expect(app.describeTargets(["page"])).toBe("Pages");
    });

    it("leaves a value that is already ['page'] alone", () => {
        const app = createApp();
        const onChange = vi.fn();

        render(React.createElement(app.TargetsRenderer, { value: ["page"], onChange }));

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
