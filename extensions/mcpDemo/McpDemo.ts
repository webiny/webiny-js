import { createFeature } from "webiny/api";
import { StoreHoursTool } from "./StoreHoursTool.js";
import { TunnelOAuthIssuer } from "./TunnelOAuthIssuer.js";

export default createFeature({
    name: "McpDemo/StoreHours",
    register(container) {
        container.register(StoreHoursTool);
        container.registerDecorator(TunnelOAuthIssuer);
    }
});
