import { useFeature } from "@webiny/app";
import { EcommerceApiProvider } from "./EcommerceApiProvider.js";
import { GetEcommerceSettingsFeature } from "~/features/ecommerce/settings/getSettings/index.js";

let ecommerceApiProvider: EcommerceApiProvider;

export const useEcommerceApiProvider = () => {
    const { useCase: getSettings } = useFeature(GetEcommerceSettingsFeature);

    if (!ecommerceApiProvider) {
        ecommerceApiProvider = new EcommerceApiProvider(async (name: string) => {
            const result = await getSettings.execute();
            if (result.isFail()) {
                // The provider's callback rejects on failure.
                throw result.error;
            }
            return result.value[name];
        });
    }

    return ecommerceApiProvider;
};
