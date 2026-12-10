import { useToast } from "@webiny/admin-ui";
import type { IMenuListPresenter } from "../abstractions.js";

/** Opens the Detach dialog; a detach shows a toast (placeholder wording). */
export const useDetachCopy = (presenter: IMenuListPresenter) => {
    const toast = useToast();

    return (menuId: string): void => {
        presenter.openDetach(menuId, (title, languageLabel) => {
            toast.showSuccessToast({ title: `${title} (${languageLabel}) is now its own menu.` });
        });
    };
};
