import { BulkActionState } from "@webiny/app-admin/components/BulkActions/BulkActionState.js";
import { BulkActionResult } from "@webiny/app-admin/components/BulkActions/BulkActionResult.js";
import type { FmFile } from "~/features/shared/types.js";
import { BulkDeleteFilesByIdsUseCase } from "~/features/bulkDeleteFilesByIds/abstractions.js";
import { BulkDeleteFilesPresenter as Abstraction } from "./abstractions.js";

class BulkDeleteFilesPresenterImpl implements Abstraction.Interface {
    private state = new BulkActionState();

    constructor(private bulkDeleteFiles: BulkDeleteFilesByIdsUseCase.Interface) {}

    get vm() {
        return this.state.vm;
    }

    async execute(files: FmFile[]): Promise<void> {
        await this.state.run(async () => {
            const outcome = await this.bulkDeleteFiles.execute({
                ids: files.map(file => file.id)
            });
            return BulkActionResult.fromOutcome(
                files.map(file => ({ id: file.id, title: file.name })),
                outcome,
                {
                    success: "File successfully deleted."
                }
            );
        });
    }
}

export const BulkDeleteFilesPresenter = Abstraction.createImplementation({
    implementation: BulkDeleteFilesPresenterImpl,
    dependencies: [BulkDeleteFilesByIdsUseCase]
});
