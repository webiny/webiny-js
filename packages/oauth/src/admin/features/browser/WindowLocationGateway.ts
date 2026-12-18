import { BrowserLocationGateway as GatewayAbstraction } from "./abstractions.js";

class WindowLocationGatewayImpl implements GatewayAbstraction.Interface {
    current() {
        return {
            pathname: window.location.pathname,
            search: window.location.search
        };
    }

    leaveTo(url: string): void {
        window.location.assign(url);
    }
}

export const WindowLocationGateway = GatewayAbstraction.createImplementation({
    implementation: WindowLocationGatewayImpl,
    dependencies: []
});
