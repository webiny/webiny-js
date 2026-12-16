import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationCmsEntry } from "~/api/domain/NavigationCmsEntry.js";
import type { GetPreviewCmsEntryError } from "./GetPreviewCmsEntryRepository.js";
import type { GetPreviewCmsEntryParams } from "./GetPreviewCmsEntryRepository.js";

export interface IGetPreviewCmsEntryUseCase {
    /** The entry a URL template preview renders, read with the caller's permissions. */
    execute(
        params: GetPreviewCmsEntryParams
    ): Promise<Result<NavigationCmsEntry | null, GetPreviewCmsEntryError>>;
}

export const GetPreviewCmsEntryUseCase = createAbstraction<IGetPreviewCmsEntryUseCase>(
    "NavigationMenusCms/GetPreviewCmsEntryUseCase"
);

export namespace GetPreviewCmsEntryUseCase {
    export type Interface = IGetPreviewCmsEntryUseCase;
    export type Error = GetPreviewCmsEntryError;
}
