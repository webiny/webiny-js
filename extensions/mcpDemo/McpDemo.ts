import { createFeature } from "webiny/api";
import { StoreHoursTool } from "./StoreHoursTool.js";

export default createFeature({
    name: "McpDemo/StoreHours",
    register(container) {
        container.register(StoreHoursTool);
    }
});
