import { createFeature } from "@webiny/feature/api";
import { WatchRecordRepository } from "./WatchRecordRepository.js";

export const WatchRecordsFeature = createFeature({
    name: "NavigationMenus/WatchRecords",
    register(container) {
        container.register(WatchRecordRepository).inSingletonScope();
    }
});
