import { useToast } from "@webiny/admin-ui";
import type { IMenuListPresenter } from "../abstractions.js";

/** Retries a stopped duplicate; a failure shows as a toast, as for Rebuild. */
export const useRetryDuplicate = (presenter: IMenuListPresenter) => {
    const toast = useToast();

    return async (menuId: string): Promise<void> => {
        const { error } = await presenter.retryDuplicate(menuId);
        if (error) {
            toast.showWarningToast({ title: error });
        }
    };
};
