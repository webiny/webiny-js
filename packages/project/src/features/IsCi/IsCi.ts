import { createImplementation } from "@webiny/di";
import { GetIsCiService } from "~/abstractions/index.js";
import { IsCi } from "~/abstractions/index.js";

export class DefaultIsCi implements IsCi.Interface {
    constructor(private getIsCiService: GetIsCiService.Interface) {}

    execute() {
        return this.getIsCiService.execute();
    }
}

export const isCi = createImplementation({
    abstraction: IsCi,
    implementation: DefaultIsCi,
    dependencies: [GetIsCiService]
});
