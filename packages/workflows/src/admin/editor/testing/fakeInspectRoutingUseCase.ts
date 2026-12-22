import type { Mock } from "vitest";
import type { InspectRoutingUseCase } from "~/admin/editor/useCases/inspectRouting/abstractions.js";

export interface FakeInspectRoutingUseCase extends InspectRoutingUseCase.Interface {
    execute: Mock<InspectRoutingUseCase.Interface["execute"]>;
}
