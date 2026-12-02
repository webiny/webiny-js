import { describe, it, expect, vi } from "vitest";
import { Container } from "@webiny/di";
import { LocalStorage } from "@webiny/app/features/localStorage/index.js";
import { TenancyFeature } from "./feature.js";

const createLocalStorage = (): LocalStorage.Interface => {
    const values = new Map<string, any>();
    return {
        get: key => values.get(key),
        set: (key, value) => {
            values.set(key, value);
        },
        remove: key => {
            values.delete(key);
        },
        clear: () => values.clear(),
        keys: () => Array.from(values.keys())
    };
};

const createService = () => {
    const container = new Container();
    container.registerInstance(LocalStorage, createLocalStorage());
    TenancyFeature.register(container);
    return TenancyFeature.resolve(container).service;
};

describe("TenantContext", () => {
    it("tells its listeners where the admin should open after a switch", () => {
        const service = createService();
        const onChange = vi.fn();
        service.onTenantChange(onChange);

        service.setTenant("acme", { redirectTo: "/cms/content-entries/wbyTenant" });

        expect(onChange).toHaveBeenCalledWith("acme", {
            redirectTo: "/cms/content-entries/wbyTenant"
        });
    });

    it("passes no target when the caller gives none", () => {
        const service = createService();
        service.setTenant("acme");
        const onChange = vi.fn();
        service.onTenantChange(onChange);

        service.setTenant("root");

        expect(onChange).toHaveBeenCalledWith("root", {});
    });

    it("doesn't notify when the tenant stays the same", () => {
        const service = createService();
        service.setTenant("acme");
        const onChange = vi.fn();
        service.onTenantChange(onChange);

        service.setTenant("acme", { redirectTo: "/somewhere" });

        expect(onChange).not.toHaveBeenCalled();
    });
});
