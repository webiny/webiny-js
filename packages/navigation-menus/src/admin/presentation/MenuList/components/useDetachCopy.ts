import { useToast } from "@webiny/admin-ui";
import { DetachCopyText } from "../../Lifecycle/DetachCopyText.js";
import type { MenuListPresenter } from "../abstractions.js";

export const useDetachCopy = (presenter: MenuListPresenter.Interface) => {
    const toast = useToast();

    return (menuId: string): void => {
        presenter.openDetach(menuId, (title, languageLabel) => {
            const text = DetachCopyText.of(title, languageLabel);
            toast.showSuccessToast({ title: text });
        });
    };
};
