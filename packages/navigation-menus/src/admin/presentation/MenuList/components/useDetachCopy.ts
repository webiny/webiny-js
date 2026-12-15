import { useToast } from "@webiny/admin-ui";
import { DetachCopyText } from "~/admin/presentation/Lifecycle/DetachCopyText.js";
import type { MenuListPresenter } from "~/admin/presentation/MenuList/abstractions.js";

export const useDetachCopy = (presenter: MenuListPresenter.Interface) => {
    const toast = useToast();

    return (menuId: string): void => {
        presenter.openDetach(menuId, (title, languageLabel) => {
            const text = DetachCopyText.of(title, languageLabel);
            toast.showSuccessToast({ title: text });
        });
    };
};
