interface MenuItemCmsEntryTarget {
    _uniqueItemId: string;
    id: string;
    entryId: string;
    title: string;
    whatever: any;
}

interface MenuItemUrlTarget {
    _uniqueItemId: string;
    url: string;
    target: "blank" | "self" | "etc...";
}

interface MenuItemWebsiteBuilderPageTarget {
    _uniqueItemId: string;
    id: string;
    title: string;
}

type MenuItemTarget = MenuItemUrlTarget | MenuItemCmsEntryTarget | MenuItemWebsiteBuilderPageTarget;

interface MenuItem {
    title: string;
    target: MenuItemTarget;
}

interface Menu {
    title: string;
    whatever: any;
    items: MenuItem[];
}

class MenuFieldExtensionImpl implements MenuFieldExtensionAbstraction.Interface {
    public async execute(fields) {
        // this adds fields to the model.fields.items.item or whatever is called
        // items is array of object fields, item is an object field. and we can extend it like this
        fields.add("icon", field => {
            field
                .type("text")
                .label("Icon")
                .renderer("my-custom-renderer")
                .validation(validation => {
                    // some validation, if its done like this
                });
        });
    }
}

export const MenuFieldExtension = MenuFieldExtensionAbstraction.createImplementation({
    implementation: MenuFieldExtensionImpl,
    dependencies: []
});
