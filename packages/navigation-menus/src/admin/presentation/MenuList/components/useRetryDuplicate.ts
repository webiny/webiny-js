import { useToast } from "@webiny/admin-ui";
import type { MenuListPresenter } from "~/admin/presentation/MenuList/abstractions.js";

export const useRetryDuplicate = (presenter: MenuListPresenter.Interface) => {
    const toast = useToast();

    return async (menuId: string): Promise<void> => {
        const { error } = await presenter.retryDuplicate(menuId);
        if (error) {
            toast.showWarningToast({ title: error });
        }
    };
};
