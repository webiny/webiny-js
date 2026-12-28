import { createFeature } from "@webiny/feature/api";
import { DescribeNodeTypeUseCase } from "./DescribeNodeTypeUseCase.js";

export const DescribeNodeTypeFeature = createFeature({
    name: "NavigationMenus/DescribeNodeType",
    register(container) {
        container.register(DescribeNodeTypeUseCase);
    }
});
