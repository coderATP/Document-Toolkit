
import { getIcon } from "../utils/icon-utils.js";
import { ColorPicker } from "../components/color-picker.js";

export class PdfTextFormatter {

    constructor(app) {
        this.app = app;
        this.layer = app.ui.elements.annotationLayer;
        this.toolbarManager = app.toolbarManager;

        this.toolbar = null;

        this.fontSizeInput = null;

        this.textColorInput = null;
        this.textColorPicker = null;

        this.backgroundColorInput = null;
        this.backgroundColorPicker = null;

        this.clearBackgroundButton = null;
        this.deleteButton = null;

        this.formatButtons = {};

        this.defaultBackgroundColor = "#ffff00";

        this.createToolbar();
        this.bindEvents();
    }

    createToolbar() {
        this.toolbar = document.createElement("div");
        this.toolbar.className = "text-formatter";

        this.createFontSizeControl();

        this.addDivider();

        this.createTextColorControl();

        this.createBackgroundColorControl();

        this.addDivider();

        this.createFormattingControls();

        this.addDivider();

        this.createActionControls();

        this.toolbarManager.registerMode(
            "text-formatting",
            this.toolbar
        );
    }

    createFontSizeControl() {
        const group = document.createElement("div");

        group.className =
            "formatter-group formatter-size-control";

        this.fontSizeInput = document.createElement("input");
        this.fontSizeInput.type = "hidden";
        this.fontSizeInput.value = "16";

        const decreaseButton = document.createElement("button");

        decreaseButton.type = "button";
        decreaseButton.className = "formatter-font-size-button";
        decreaseButton.title = "Decrease font size";
        decreaseButton.setAttribute(
            "aria-label",
            "Decrease font size"
        );
        decreaseButton.textContent = "A−";

        const increaseButton = document.createElement("button");

        increaseButton.type = "button";
        increaseButton.className = "formatter-font-size-button";
        increaseButton.title = "Increase font size";
        increaseButton.setAttribute(
            "aria-label",
            "Increase font size"
        );
        increaseButton.textContent = "A+";

        decreaseButton.addEventListener("click", () => {
            this.adjustFontSize(-2);
        });

        increaseButton.addEventListener("click", () => {
            this.adjustFontSize(2);
        });

        group.appendChild(decreaseButton);
        group.appendChild(increaseButton);
        group.appendChild(this.fontSizeInput);

        this.toolbar.appendChild(group);
    }

    adjustFontSize(change) {
        if (this.app.annotations.selectedId === null) {
            return;
        }

        const currentSize = Number(
            this.fontSizeInput.value || 16
        );

        const newSize = Math.min(
            72,
            Math.max(8, currentSize + change)
        );

        if (newSize === currentSize) {
            return;
        }

        this.app.annotations.setSelectedFontSize(newSize);

        this.syncSelection();
    }

    createTextColorControl() {
        const group = document.createElement("div");
        group.className = "formatter-group";

        const control = document.createElement("div");
        control.className = "formatter-color-control";
        control.title = "Text colour";

        this.textColorInput = document.createElement("input");
        this.textColorInput.type = "hidden";

        this.textColorInput.value =
            this.app.ui.elements.textColor?.value || "#000000";

        this.textColorPicker = new ColorPicker({
            color: this.textColorInput.value,
            showOpacity: false,

            onChange: color => {
                this.textColorInput.value = color;

                this.app.ui.elements.textColor.value = color;

                if (this.app.annotations.selectedId !== null) {
                    this.app.annotations.setSelectedTextColor(
                        color
                    );
                }
            }
        });

        const label = document.createElement("span");
        label.textContent = "Text Colour";

        control.appendChild(this.textColorPicker.element);
        control.appendChild(label);
        control.appendChild(this.textColorInput);

        group.appendChild(control);

        this.toolbar.appendChild(group);
    }

    createBackgroundColorControl() {
        const group = document.createElement("div");
        group.className = "formatter-group";

        const control = document.createElement("div");
        control.className = "formatter-color-control";
        control.title = "Background colour";

        this.backgroundColorInput = document.createElement("input");
        this.backgroundColorInput.type = "hidden";
        this.backgroundColorInput.value =
            this.defaultBackgroundColor;

        this.backgroundColorPicker = new ColorPicker({
            color: this.defaultBackgroundColor,
            showOpacity: false,

            onChange: color => {
                this.backgroundColorInput.value = color;

                if (this.app.annotations.selectedId === null) {
                    return;
                }

                this.app.annotations.setSelectedBackgroundColor(
                    color
                );
            }
        });

        const label = document.createElement("span");
        label.textContent = "BG Colour";

        control.appendChild(this.backgroundColorPicker.element);
        control.appendChild(label);
        control.appendChild(this.backgroundColorInput);

        group.appendChild(control);

        this.clearBackgroundButton = this.createButton(
            "clear-background",
            "Clear text background",
            "Clear BG",
            "eraser"
        );

        this.clearBackgroundButton.classList.add(
            "formatter-clear-background"
        );

        group.appendChild(this.clearBackgroundButton);

        this.toolbar.appendChild(group);
    }

    createFormattingControls() {
        const group = document.createElement("div");
        group.className = "formatter-group";

        this.addFormatButton(
            group,
            "bold",
            "Bold",
            "bold"
        );

        this.addFormatButton(
            group,
            "italic",
            "Italic",
            "italic"
        );

        this.addFormatButton(
            group,
            "underline",
            "Underline",
            "underline"
        );

        this.addFormatButton(
            group,
            "strikethrough",
            "Strikethrough",
            "strikethrough"
        );

        this.addFormatButton(
            group,
            "doubleStrikethrough",
            "Double strikethrough",
            "double-strikethrough"
        );

        this.toolbar.appendChild(group);
    }

    createActionControls() {
        const group = document.createElement("div");
        group.className = "formatter-group";

        this.deleteButton = this.createButton(
            "delete",
            "Delete text annotation",
            "Delete",
            "trash-2",
            true
        );

        group.appendChild(this.deleteButton);

        this.toolbar.appendChild(group);
    }

    addDivider() {
        const divider = document.createElement("div");
        divider.className = "formatter-divider";

        this.toolbar.appendChild(divider);
    }

    createButton(
        action,
        title,
        label,
        iconName,
        danger = false
    ) {
        const button = document.createElement("button");

        button.type = "button";

        button.className =
            "tool-button formatter-button" +
            (danger ? " formatter-delete tool-danger" : "");

        button.title = title;

        button.setAttribute("aria-label", title);

        button.dataset.action = action;

        button.innerHTML = `
            ${getIcon(iconName, {
                size: 19,
                className: "formatter-icon",
                strokeWidth: 2
            })}

            <span>${label}</span>
        `;

        return button;
    }

    addFormatButton(
        container,
        format,
        title,
        iconName
    ) {
        const button = this.createButton(
            format,
            title,
            title,
            iconName
        );

        button.dataset.format = format;

        this.formatButtons[format] = button;

        container.appendChild(button);
    }

    bindEvents() {
        this.toolbar.addEventListener("pointerdown", event => {
            event.stopPropagation();
        });

        this.fontSizeInput.addEventListener("change", () => {
            const fontSize = Number(
                this.fontSizeInput.value
            );

            if (
                !Number.isFinite(fontSize) ||
                fontSize <= 0 ||
                this.app.annotations.selectedId === null
            ) {
                return;
            }

            this.app.annotations.setSelectedFontSize(
                fontSize
            );

            this.syncSelection();
        });

        this.clearBackgroundButton.addEventListener(
            "click",
            () => {
                if (this.app.annotations.selectedId === null) {
                    return;
                }

                this.app.annotations.setSelectedBackgroundColor(
                    "transparent"
                );

                this.syncSelection();
            }
        );

        Object.entries(this.formatButtons).forEach(
            ([format, button]) => {
                button.addEventListener("click", () => {
                    this.toggleFormat(format);
                });
            }
        );

        this.deleteButton.addEventListener("click", () => {
            if (this.app.annotations.selectedId === null) {
                return;
            }

            this.app.annotations.deleteSelected();
            this.hide();
        });
    }

    toggleFormat(format) {
        const annotation = this.app.annotations.findAnnotation(
            this.app.annotations.selectedId
        );

        if (!annotation) {
            return;
        }

        const nextValue = !Boolean(annotation[format]);

        this.app.annotations.setSelectedFormatting(
            format,
            nextValue
        );

        this.syncSelection();
    }

    syncSelection() {
        const selectedId =
            this.app.annotations.selectedId;

        if (selectedId === null) {
            this.hide();
            return;
        }

        const annotation =
            this.app.annotations.findAnnotation(selectedId);

        if (!annotation) {
            this.hide();
            return;
        }

        this.fontSizeInput.value = String(
            annotation.fontSize || 16
        );

        if (this.isValidColor(annotation.color)) {
            this.textColorInput.value = annotation.color;

            this.textColorPicker.setColor(
                annotation.color
            );
        }

        const backgroundColor =
            this.isValidColor(annotation.backgroundColor)
                ? annotation.backgroundColor
                : this.defaultBackgroundColor;

        this.backgroundColorInput.value = backgroundColor;

        this.backgroundColorPicker.setColor(
            backgroundColor
        );

        Object.entries(this.formatButtons).forEach(
            ([format, button]) => {
                const isActive =
                    Boolean(annotation[format]);

                button.classList.toggle(
                    "active",
                    isActive
                );

                button.setAttribute(
                    "aria-pressed",
                    String(isActive)
                );
            }
        );

        this.toolbarManager.showMode("text-formatting");
    }

    isValidColor(color) {
        if (!color || color === "transparent") {
            return false;
        }

        return /^#[0-9a-f]{6}$/i.test(color);
    }

    hide() {
        if (
            this.toolbarManager.getActiveMode() ===
            "text-formatting"
        ) {
            this.toolbarManager.showDefault();
        }
    }

    destroy() {
        this.hide();

        if (this.textColorPicker) {
            this.textColorPicker.destroy();
            this.textColorPicker = null;
        }

        if (this.backgroundColorPicker) {
            this.backgroundColorPicker.destroy();
            this.backgroundColorPicker = null;
        }

        if (this.toolbar) {
            this.toolbar.remove();
            this.toolbar = null;
        }
    }
}
