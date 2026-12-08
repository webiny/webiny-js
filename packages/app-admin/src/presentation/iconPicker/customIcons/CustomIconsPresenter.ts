import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { ListCustomIconsUseCase } from "~/features/iconPicker/listCustomIcons/abstractions.js";
import type { ICustomIcon } from "~/features/iconPicker/listCustomIcons/abstractions.js";
import { CustomIconsPresenter as Abstraction } from "./abstractions.js";
import { type ICustomIconsPresenter } from "./abstractions.js";
import { type ICustomIconsViewModel } from "./abstractions.js";

class CustomIconsPresenterImpl implements ICustomIconsPresenter {
    private _loading = true;
    private _icons: ICustomIcon[] = [];
    private _initialized = false;

    constructor(private listCustomIcons: ListCustomIconsUseCase.Interface) {
        makeAutoObservable<CustomIconsPresenterImpl, "listCustomIcons" | "_initialized">(this, {
            listCustomIcons: false,
            _initialized: false
        });
    }

    get vm(): ICustomIconsViewModel {
        return {
            loading: this._loading,
            icons: this._icons
        };
    }

    async load(): Promise<ICustomIcon[]> {
        if (this._initialized) {
            return this._icons;
        }
        this._initialized = true;

        const result = await this.listCustomIcons.execute();
        // The icon pack provider expects the load to reject on failure, as it always has.
        if (result.isFail()) {
            throw result.error;
        }

        const icons = result.value;
        runInAction(() => {
            this._icons = icons;
            this._loading = false;
        });
        return icons;
    }
}

export const CustomIconsPresenter = Abstraction.createImplementation({
    implementation: CustomIconsPresenterImpl,
    dependencies: [ListCustomIconsUseCase]
});
