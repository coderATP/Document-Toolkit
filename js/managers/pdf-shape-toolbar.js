
import { getIcon } from "../utils/icon-utils.js";
import { ShapePicker } from "../components/shape-picker.js";
import { ColorPicker } from "../components/color-picker.js";

export class PdfShapeToolbar {

    constructor(manager) {
        this.manager = manager;
        this.element = null;

        this.shapePicker = null;
        this.colorPicker = null;
        this.fillPicker = null;

        this.thicknessDisplay = null;
        this.selectButton = null;
        this.deleteButton = null;

        this.holdTimeout = null;
        this.repeatTimer = null;
    }

    create() {
        this.element = document.createElement("div");
        this.element.className = "text-formatter shape-toolbar";

        this.createSelectButton();
        this.addDivider();

        this.createShapePicker();
        this.addDivider();

        this.createColorPicker();
        this.addDivider();

        this.createFillColorPicker();
        this.addDivider();

        this.createThicknessControl();
        this.addDivider();

        this.createDeleteButton();
        this.addDivider();

        this.createCloseButton();

        this.element.addEventListener("pointerdown", event => {
            event.stopPropagation();
        });

        this.manager.toolbarManager.registerMode(
            "shape-tools",
            this.element
        );

        return this.element;
    }

    createSelectButton() {
        this.selectButton = document.createElement("button");
        this.selectButton.type = "button";
        this.selectButton.className =
            "tool-button formatter-button shape-select-mode";

        this.selectButton.title = "Select shapes";
        this.selectButton.innerHTML =
            getIcon("mouse-pointer") + "<span>Select</span>";

        this.selectButton.addEventListener("click", () => {
            this.manager.setSelectMode(
                !this.manager.selectMode
            );
        });

        this.element.appendChild(this.selectButton);
    }

    createShapePicker() {
        const group = document.createElement("div");
        group.className =
            "formatter-group shape-picker-group";

        this.shapePicker = new ShapePicker({
            selectedShape: this.manager.shapeType,

            onSelect: shapeType => {
                this.manager.shapeType = shapeType;
                this.updateFillAvailability();
            }
        });

        group.appendChild(this.shapePicker.element);
        this.element.appendChild(group);
    }

    createColorPicker() {
        const group = document.createElement("div");
        group.className = "formatter-group";

        this.colorPicker = new ColorPicker({
            color: this.manager.color,
            showOpacity: false,

            onChange: color => {
                this.manager.color = color;

                this.manager.updateSelectedShape({
                    color
                });
            }
        });

        const label = document.createElement("span");
        label.className = "formatter-label";
        label.textContent = "Stroke Colour";

        this.colorPicker.element.appendChild(label);

        group.appendChild(this.colorPicker.element);
        this.element.appendChild(group);
    }

    createFillColorPicker() {
        const group = document.createElement("div");
        group.className =
            "formatter-group shape-fill-control";

        this.fillPicker = new ColorPicker({
            color: this.manager.fillColor,
            showOpacity: false,

            onChange: color => {
                this.manager.fillColor = color;

                this.manager.updateSelectedShape({
                    fillColor: color
                });
            }
        });

        const label = document.createElement("span");
        label.className = "formatter-label";
        label.textContent = "Fill Colour";

        this.fillPicker.element.appendChild(label);

        group.appendChild(this.fillPicker.element);
        this.element.appendChild(group);
    }

    createThicknessControl() {
        const group = document.createElement("div");
        group.className =
            "formatter-group shape-thickness-control";

        const label = document.createElement("span");
        label.className = "formatter-label";
        label.textContent = "Thickness";

        const controls = document.createElement("div");
        controls.className = "shape-thickness-controls";

        this.thicknessDisplay = document.createElement("span");
        this.thicknessDisplay.className =
            "shape-thickness-value";

        this.thicknessDisplay.textContent =
            this.manager.thickness.toFixed(1);

        const decrease = this.createThicknessButton(
            "−",
            "Decrease thickness",
            -1
        );

        const increase = this.createThicknessButton(
            "+",
            "Increase thickness",
            1
        );

        controls.append(
            decrease,
            this.thicknessDisplay,
            increase
        );

        group.append(controls, label);
        this.element.appendChild(group);
    }

    createThicknessButton(text, title, direction) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "shape-thickness-button";
        button.textContent = text;
        button.title = title;
        button.setAttribute("aria-label", title);

        button.addEventListener("pointerdown", event => {
            event.preventDefault();
            event.stopPropagation();

            button.setPointerCapture(event.pointerId);
            this.startThicknessChange(direction);
        });

        [
            "pointerup",
            "pointercancel",
            "lostpointercapture"
        ].forEach(type => {
            button.addEventListener(type, () => {
                this.stopThicknessChange();
            });
        });

        button.addEventListener("contextmenu", event => {
            event.preventDefault();
        });

        return button;
    }

    startThicknessChange(direction) {
        this.stopThicknessChange();

        this.changeThickness(direction);

        this.holdTimeout = setTimeout(() => {
            this.repeatTimer = setInterval(() => {
                this.changeThickness(direction);
            }, 120);
        }, 400);
    }

    changeThickness(direction) {
        const manager = this.manager;

        manager.thickness = Math.min(
            20,
            Math.max(
                0.5,
                Math.round(
                    (manager.thickness + direction * 0.5) * 10
                ) / 10
            )
        );

        this.thicknessDisplay.textContent =
            manager.thickness.toFixed(1);

        manager.updateSelectedShape({
            thickness: manager.thickness
        });
    }

    stopThicknessChange() {
        clearTimeout(this.holdTimeout);
        clearInterval(this.repeatTimer);

        this.holdTimeout = null;
        this.repeatTimer = null;
    }

    createDeleteButton() {
        this.deleteButton = document.createElement("button");
        this.deleteButton.type = "button";
        this.deleteButton.className =
            "tool-button formatter-button shape-delete-button";

        this.deleteButton.title = "Delete selected shape";
        this.deleteButton.setAttribute(
            "aria-label",
            "Delete selected shape"
        );

        this.deleteButton.innerHTML =
            getIcon("trash-2") + "<span>Delete</span>";

        this.deleteButton.disabled = true;

        this.deleteButton.addEventListener("click", () => {
            this.manager.deleteSelectedShape();
        });

        this.element.appendChild(this.deleteButton);
    }

    createCloseButton() {
        const button = document.createElement("button");
        button.type = "button";
        button.className =
            "tool-button formatter-button drawing-tool-button";

        button.title = "Close shape tools";
        button.innerHTML =
            getIcon("x") + "<span>Close</span>";

        button.addEventListener("click", () => {
            this.manager.closeMode();
        });

        this.element.appendChild(button);
    }

    addDivider() {
        const divider = document.createElement("div");
        divider.className = "formatter-divider";
        this.element.appendChild(divider);
    }

    updateSelectButton(active) {
        this.selectButton?.classList.toggle("active", active);
    }

    updateDeleteButton(enabled) {
        if (this.deleteButton) {
            this.deleteButton.disabled = !enabled;
        }
    }

    updateThickness(value) {
        if (this.thicknessDisplay) {
            this.thicknessDisplay.textContent =
                Number(value).toFixed(1);
        }
    }

    updateShape(shapeType) {
        this.shapePicker?.setSelectedShape(shapeType);
        this.updateFillAvailability();
    }

    updateColor(color) {
        this.colorPicker?.setColor(color);
    }

    updateFillColor(color) {
        this.fillPicker?.setColor(color);
    }

    updateFillAvailability() {
        const enabled = !["line", "arrow"].includes(
            this.manager.shapeType
        );

        if (!this.fillPicker) {
            return;
        }

        this.fillPicker.element.style.opacity =
            enabled ? "1" : "0.45";

        this.fillPicker.element.style.pointerEvents =
            enabled ? "" : "none";
    }

    closePickers() {
        this.shapePicker?.close();
    }

    destroy() {
        this.stopThicknessChange();

        this.shapePicker?.destroy();
        this.colorPicker?.destroy();
        this.fillPicker?.destroy();

        this.element?.remove();

        this.element = null;
    }
}
