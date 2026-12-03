
import { getIcon } from "../utils/icon-utils.js";

export class ShapePicker {

    constructor({
        selectedShape = "rectangle",
        onSelect = () => {}
    } = {}) {
        this.selectedShape = selectedShape;
        this.onSelect = onSelect;

        this.element = null;
        this.overlay = null;
        this.grid = null;
        this.trigger = null;
        this.triggerIcon = null;

        this.shapes = [
            {
                type: "rectangle",
                label: "Rectangle",
                icon: "rectangle"
            },
            {
                type: "roundedRectangle",
                label: "Rounded rectangle",
                icon: "rounded-rectangle"
            },
            {
                type: "ellipse",
                label: "Ellipse / Circle",
                icon: "ellipse"
            },
            {
                type: "triangle",
                label: "Triangle",
                icon: "triangle"
            },
            {
                type: "rightTriangle",
                label: "Right triangle",
                icon: "right-triangle"
            },
            {
                type: "line",
                label: "Line",
                icon: "line"
            },
            {
                type: "arrow",
                label: "Arrow",
                icon: "arrow"
            },
            {
                type: "diamond",
                label: "Diamond",
                icon: "diamond"
            },
            {
                type: "star",
                label: "Star",
                icon: "star"
            }
        ];

        this.handleKeyDown =
            this.handleKeyDown.bind(this);

        this.create();
    }

    create() {
        this.element = document.createElement("div");

        this.element.className =
            "shape-picker-control";

        // Shape icon button
        this.trigger = document.createElement("button");

        this.trigger.type = "button";

        this.trigger.className =
            "shape-picker-trigger";

        this.trigger.title = "Choose a shape";

        this.trigger.setAttribute(
            "aria-label",
            "Choose a shape"
        );

        this.trigger.setAttribute(
            "aria-haspopup",
            "dialog"
        );

        this.trigger.setAttribute(
            "aria-expanded",
            "false"
        );

        this.triggerIcon = document.createElement("span");

        this.triggerIcon.className =
            "shape-picker-trigger-icon";

        this.trigger.appendChild(this.triggerIcon);

        this.trigger.addEventListener("click", () => {
            this.toggle();
        });

        // Shape label outside the button
        const label = document.createElement("span");

        label.className =
            "shape-picker-trigger-label";

        label.textContent = "Shape";

        this.element.appendChild(this.trigger);
        this.element.appendChild(label);

        this.createModal();
        this.updateTrigger();
    }

    createModal() {
        this.overlay = document.createElement("div");

        this.overlay.className =
            "shape-picker-overlay";

        this.overlay.setAttribute(
            "aria-hidden",
            "true"
        );

        const modal = document.createElement("div");

        modal.className =
            "shape-picker-modal";

        modal.setAttribute("role", "dialog");

        modal.setAttribute(
            "aria-label",
            "Choose a shape"
        );

        // Header
        const header = document.createElement("div");

        header.className =
            "shape-picker-header";

        const title = document.createElement("span");

        title.className =
            "shape-picker-title";

        title.textContent = "Choose shape";

        const closeButton = document.createElement("button");

        closeButton.type = "button";

        closeButton.className =
            "shape-picker-close";

        closeButton.title = "Close";

        closeButton.setAttribute(
            "aria-label",
            "Close shape picker"
        );

        closeButton.innerHTML = getIcon("x", {
            size: 18
        });

        closeButton.addEventListener("click", () => {
            this.close();
            this.trigger.focus();
        });

        header.appendChild(title);
        header.appendChild(closeButton);

        // Shape grid
        this.grid = document.createElement("div");

        this.grid.className =
            "shape-picker-grid";

        this.shapes.forEach(shape => {
            const button = document.createElement("button");

            button.type = "button";

            button.className =
                "shape-picker-option";

            button.dataset.shape = shape.type;

            button.title = shape.label;

            button.setAttribute(
                "aria-label",
                shape.label
            );

            button.setAttribute(
                "aria-pressed",
                "false"
            );

            button.innerHTML = getIcon(shape.icon, {
                size: 25,
                className: "pdf-icon"
            });

            button.addEventListener("click", () => {
                this.selectShape(shape.type);
            });

            this.grid.appendChild(button);
        });

        modal.appendChild(header);
        modal.appendChild(this.grid);

        this.overlay.appendChild(modal);

        // Close when backdrop is clicked
        this.overlay.addEventListener(
            "pointerdown",
            event => {
                if (event.target === this.overlay) {
                    this.close();
                    this.trigger.focus();
                }
            }
        );

        document.body.appendChild(this.overlay);
    }

    updateTrigger() {
        const shape = this.shapes.find(item => {
            return item.type === this.selectedShape;
        });

        if (!shape) return;

        this.triggerIcon.innerHTML = getIcon(
            shape.icon,
            {
                size: 24,
                className: "pdf-icon"
            }
        );

        this.trigger.title =
            `Selected shape: ${shape.label}`;

        this.trigger.setAttribute(
            "aria-label",
            `Selected shape: ${shape.label}. Choose another shape.`
        );
    }

    updateSelectedOption() {
        if (!this.grid) return;

        this.grid
            .querySelectorAll(".shape-picker-option")
            .forEach(button => {
                const selected =
                    button.dataset.shape === this.selectedShape;

                button.classList.toggle(
                    "selected",
                    selected
                );

                button.setAttribute(
                    "aria-pressed",
                    String(selected)
                );
            });
    }

    selectShape(shapeType) {
        const shape = this.shapes.find(item => {
            return item.type === shapeType;
        });

        if (!shape) return;

        this.selectedShape = shapeType;

        this.updateTrigger();
        this.updateSelectedOption();

        this.close();

        this.onSelect(shapeType);
    }

    setSelectedShape(shapeType) {
        const shape = this.shapes.find(item => {
            return item.type === shapeType;
        });

        if (!shape) return;

        this.selectedShape = shapeType;

        this.updateTrigger();
        this.updateSelectedOption();
    }

    open() {
        if (!this.overlay) return;

        if (this.overlay.classList.contains("open")) {
            return;
        }

        this.updateSelectedOption();

        this.overlay.classList.add("open");

        this.overlay.setAttribute(
            "aria-hidden",
            "false"
        );

        this.trigger.setAttribute(
            "aria-expanded",
            "true"
        );

        document.addEventListener(
            "keydown",
            this.handleKeyDown
        );
    }

    close() {
        if (!this.overlay) return;

        this.overlay.classList.remove("open");

        this.overlay.setAttribute(
            "aria-hidden",
            "true"
        );

        this.trigger?.setAttribute(
            "aria-expanded",
            "false"
        );

        document.removeEventListener(
            "keydown",
            this.handleKeyDown
        );
    }

    toggle() {
        if (
            this.overlay?.classList.contains("open")
        ) {
            this.close();
        } else {
            this.open();
        }
    }

    handleKeyDown(event) {
        if (event.key !== "Escape") return;

        this.close();
        this.trigger?.focus();
    }

    destroy() {
        this.close();

        this.overlay?.remove();
        this.element?.remove();

        this.overlay = null;
        this.element = null;
        this.grid = null;
        this.trigger = null;
        this.triggerIcon = null;
    }
}
