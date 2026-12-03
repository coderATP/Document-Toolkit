
import { getIcon } from "../utils/icon-utils.js";
import { ColorPicker } from "../components/color-picker.js";

import { PdfDrawingInteractionManager } from "./pdf-drawing-interaction-manager.js";
import { PdfDrawingSelectionManager } from "./pdf-drawing-selection-manager.js";
import { PdfDrawingRenderer } from "./pdf-drawing-renderer.js";

export class PdfAnnotationDrawingManager {

    constructor() {
        this.app = null;
        this.annotations = null;
        this.toolbarManager = null;

        this.penButton = null;
        this.toolbar = null;

        this.selectButton = null;
        this.drawModeButton = null;
        this.eraseButton = null;
        this.closeButton = null;

        this.colorPicker = null;
        this.thicknessValue = null;

        this.isPenActive = false;
        this.isSelectActive = false;
        this.isErasing = false;

        this.color = "#123B78";
        this.thickness = 3;

        this.selectedDrawing = null;

        this.layer = null;

        this.previousTouchAction = "";
        this.previousPointerEvents = "";

        this.interactionManager = null;
        this.selectionManager = null;
        this.renderer = null;

        this.handlePenButtonClick =
            this.handlePenButtonClick.bind(this);
    }


    initialize(annotations) {
        this.annotations = annotations;
        this.app = annotations.app;

        if (!this.app) {
            console.error(
                "Drawing manager: Main application reference is missing."
            );
            return;
        }

        this.toolbarManager = this.app.toolbarManager;
        this.layer = document.getElementById("annotationLayer");
        this.penButton = document.getElementById("drawButton");

        if (
            !this.penButton ||
            !this.layer ||
            !this.toolbarManager
        ) {
            console.error(
                "Drawing manager: Required elements or toolbar manager not found."
            );
            return;
        }

        this.renderer = new PdfDrawingRenderer(this);
        this.selectionManager =
            new PdfDrawingSelectionManager(this);

        this.interactionManager =
            new PdfDrawingInteractionManager(this);

        this.createToolbar();
        this.bindEvents();

        this.interactionManager.initialize();
    }


    /* =====================================================
       TOOLBAR
    ===================================================== */

    createToolbar() {
        this.toolbar = document.createElement("div");
        this.toolbar.className =
            "text-formatter drawing-toolbar";

        this.createSelectButton();

        this.addDivider();

        this.createDrawingModeButton();
        this.createEraseButton();

        this.addDivider();

        this.createColorControl();

        this.toolbar.appendChild(
            this.createThicknessControl()
        );

        this.addDivider();

        this.createCloseButton();

        this.toolbarManager.registerMode(
            "drawing-tools",
            this.toolbar
        );
    }


    createButton(
        action,
        title,
        label,
        iconName,
        extraClass = ""
    ) {
        const button = document.createElement("button");

        button.type = "button";

        button.className =
            "tool-button formatter-button drawing-tool-button";

        if (extraClass) {
            button.classList.add(extraClass);
        }

        button.title = title;
        button.setAttribute("aria-label", title);
        button.setAttribute("aria-pressed", "false");
        button.dataset.action = action;

        button.innerHTML = `
            ${getIcon(iconName)}
            <span>${label}</span>
        `;

        return button;
    }


    createSelectButton() {
        const group = document.createElement("div");
        group.className = "formatter-group";

        this.selectButton = this.createButton(
            "select-drawing",
            "Select and edit a drawing",
            "Select",
            "mouse-pointer-2"
        );

        group.appendChild(this.selectButton);
        this.toolbar.appendChild(group);
    }


    createDrawingModeButton() {
        const group = document.createElement("div");
        group.className = "formatter-group";

        this.drawModeButton = this.createButton(
            "draw",
            "Draw with pen",
            "Pen",
            "pen-line"
        );

        group.appendChild(this.drawModeButton);
        this.toolbar.appendChild(group);
    }


    createEraseButton() {
        const group = document.createElement("div");
        group.className = "formatter-group";

        this.eraseButton = this.createButton(
            "erase",
            "Erase individual strokes",
            "Erase",
            "eraser"
        );

        group.appendChild(this.eraseButton);
        this.toolbar.appendChild(group);
    }


    createColorControl() {
        const group = document.createElement("div");

        group.className =
            "formatter-group drawing-color-control";

        this.colorPicker = new ColorPicker({
            color: this.color,
            showOpacity: false,

            onChange: color => {
                this.color = color;

                if (this.selectionManager.hasSelection()) {
                    this.selectionManager.update({
                        color
                    });
                }
            }
        });

        const pickerElement = this.colorPicker.element;

        pickerElement.classList.add(
            "drawing-color-picker"
        );

        const label = document.createElement("span");
        label.className = "drawing-color-label";
        label.textContent = "Colour";

        group.appendChild(pickerElement);
        group.appendChild(label);

        this.toolbar.appendChild(group);
    }

createThicknessControl() {
    const container = document.createElement("div");
    
    container.className =
        "drawing-thickness-control";
    
    const controls = document.createElement("div");
    controls.className = "drawing-thickness-controls";
    
    const decreaseButton =
        document.createElement("button");
    
    decreaseButton.type = "button";
    decreaseButton.className =
        "drawing-thickness-button";
    
    decreaseButton.title = "Decrease thickness";
    decreaseButton.setAttribute(
        "aria-label",
        "Decrease thickness"
    );
    
    decreaseButton.innerHTML = getIcon("minus");
    
    this.thicknessValue =
        document.createElement("span");
    
    this.thicknessValue.className =
        "drawing-thickness-value";
    
    const increaseButton =
        document.createElement("button");
    
    increaseButton.type = "button";
    increaseButton.className =
        "drawing-thickness-button";
    
    increaseButton.title = "Increase thickness";
    increaseButton.setAttribute(
        "aria-label",
        "Increase thickness"
    );
    
    increaseButton.innerHTML = getIcon("plus");
    
    const label = document.createElement("span");
    label.className = "drawing-thickness-label";
    label.textContent = "Thickness";
    
    this.updateThicknessDisplay();
    
    const bindHoldEvents = (button, direction) => {
        
        button.addEventListener("pointerdown", event => {
            event.preventDefault();
            
            if (button.setPointerCapture) {
                try {
                    button.setPointerCapture(event.pointerId);
                } catch (error) {
                    // Continue without pointer capture.
                }
            }
            
            this.startThicknessChange(direction);
        });
        
        button.addEventListener("pointerup", () => {
            this.stopThicknessChange();
        });
        
        button.addEventListener("pointercancel", () => {
            this.stopThicknessChange();
        });
        
        button.addEventListener("lostpointercapture", () => {
            this.stopThicknessChange();
        });
        
        // Support keyboard activation.
        button.addEventListener("click", event => {
            if (event.detail === 0) {
                this.changeThickness(direction);
            }
        });
    };
    
    bindHoldEvents(decreaseButton, -1);
    bindHoldEvents(increaseButton, 1);
    
    controls.append(
        decreaseButton,
        this.thicknessValue,
        increaseButton
    );
    
    // Controls first, label underneath.
    container.append(controls, label);
    
    return container;
}

startThicknessChange(direction) {
    this.stopThicknessChange();

    this.thicknessHoldDirection = direction;
    this.thicknessHoldStartedAt = Date.now();

    // Change immediately on initial press.
    const changed = this.changeThickness(direction);

    if (!changed) {
        return;
    }

    // Start gradual repetition after a short delay.
    this.scheduleThicknessChange(350);
}


scheduleThicknessChange(delay) {
    this.stopThicknessTimer();

    this.thicknessHoldTimer = setTimeout(() => {

        const changed = this.changeThickness(
            this.thicknessHoldDirection
        );

        if (!changed) {
            this.stopThicknessChange();
            return;
        }

        const elapsed =
            Date.now() - this.thicknessHoldStartedAt;

        let nextDelay;

        if (elapsed < 1000) {
            nextDelay = 130;
        } else if (elapsed < 2000) {
            nextDelay = 85;
        } else {
            nextDelay = 45;
        }

        this.scheduleThicknessChange(nextDelay);

    }, delay);
}


stopThicknessTimer() {
    if (this.thicknessHoldTimer) {
        clearTimeout(this.thicknessHoldTimer);
        this.thicknessHoldTimer = null;
    }
}


stopThicknessChange() {
    this.stopThicknessTimer();

    this.thicknessHoldDirection = 0;
    this.thicknessHoldStartedAt = 0;
}
  changeThickness(direction) {
    const step = 0.5;

    const nextThickness =
        this.thickness + (direction * step);

    const clampedThickness = Math.min(
        10,
        Math.max(0.5, nextThickness)
    );

    this.thickness =
        Math.round(clampedThickness * 2) / 2;

    this.updateThicknessDisplay();

    if (
        this.selectionManager &&
        this.selectionManager.hasSelection()
    ) {
        const viewport =
            this.annotations.getCurrentViewport();

        if (viewport) {
            this.selectionManager.update({
                thickness:
                    this.thickness / viewport.scale
            });
        }
    }

    return this.thickness;
} 


    updateThicknessDisplay() {
    if (this.thicknessValue) {
        this.thicknessValue.textContent =
            `${this.thickness.toFixed(1)}px`;
    }
}


    createCloseButton() {
        const group = document.createElement("div");
        group.className = "formatter-group";

        this.closeButton = this.createButton(
            "close-drawing",
            "Close drawing tools",
            "Close",
            "x"
        );

        group.appendChild(this.closeButton);
        this.toolbar.appendChild(group);
    }


    addDivider() {
        const divider = document.createElement("div");
        divider.className = "formatter-divider";

        this.toolbar.appendChild(divider);
    }


    /* =====================================================
       TOOLBAR EVENTS
    ===================================================== */

    bindEvents() {
        this.penButton.addEventListener(
            "click",
            this.handlePenButtonClick
        );

        this.selectButton.addEventListener(
            "click",
            () => this.activateSelect()
        );

        this.drawModeButton.addEventListener(
            "click",
            () => this.activatePen()
        );

        this.eraseButton.addEventListener(
            "click",
            () => this.activateEraser()
        );

        this.closeButton.addEventListener(
            "click",
            () => this.closeDrawingMode()
        );

        this.toolbar.addEventListener(
            "pointerdown",
            event => event.stopPropagation()
        );
    }


    handlePenButtonClick() {
        this.toggleDrawingMode();
    }


    toggleDrawingMode() {
        if (
            this.toolbarManager.getActiveMode() ===
            "drawing-tools"
        ) {
            this.closeDrawingMode();
            return;
        }

        this.activatePen();
    }


    prepareDrawingMode() {
        if (
            !this.isPenActive &&
            !this.isSelectActive
        ) {
            this.previousTouchAction =
                this.layer.style.touchAction;

            this.previousPointerEvents =
                this.layer.style.pointerEvents;
        }

        this.interactionManager.cancelCurrentStroke();

        if (this.app.selection) {
            this.app.selection.clear();
        }

        if (this.app.formatter) {
            this.app.formatter.hide();
        }
    }


  activateSelect() {
    this.prepareDrawingMode();
    
    this.isPenActive = false;
    this.isErasing = false;
    this.isSelectActive = true;
    
    if (this.layer) {
        this.layer.style.touchAction = "none";
        this.layer.style.pointerEvents = "auto";
    }
    
    this.updateToolbarState();
    
    this.toolbarManager.showMode("drawing-tools");
}


    activatePen() {
        this.prepareDrawingMode();

        this.selectionManager.deselect();

        this.isSelectActive = false;
        this.isPenActive = true;
        this.isErasing = false;

        this.layer.style.touchAction = "none";
        this.layer.style.pointerEvents = "auto";

        this.updateToolbarState();

        this.toolbarManager.showMode("drawing-tools");
    }


    activateEraser() {
        this.prepareDrawingMode();

        this.selectionManager.deselect();

        this.isSelectActive = false;
        this.isPenActive = true;
        this.isErasing = true;

        this.layer.style.touchAction = "none";
        this.layer.style.pointerEvents = "auto";

        this.updateToolbarState();

        this.toolbarManager.showMode("drawing-tools");
    }


    closeDrawingMode() {
        this.selectionManager.deselect();
        this.deactivate();

        if (
            this.toolbarManager.getActiveMode() ===
            "drawing-tools"
        ) {
            this.toolbarManager.showDefault();
        }
    }


    deactivate() {
        this.isPenActive = false;
        this.isSelectActive = false;
        this.isErasing = false;

        this.interactionManager.cancelCurrentStroke();

        if (this.layer) {
            this.layer.style.touchAction =
                this.previousTouchAction;

            this.layer.style.pointerEvents =
                this.previousPointerEvents;
        }

        this.updateToolbarState();
    }


    updateToolbarState() {
        const states = [
            [this.selectButton, this.isSelectActive],
            [
                this.drawModeButton,
                this.isPenActive && !this.isErasing
            ],
            [
                this.eraseButton,
                this.isPenActive && this.isErasing
            ]
        ];

        states.forEach(([button, active]) => {
            if (!button) {
                return;
            }

            button.classList.toggle("active", active);

            button.setAttribute(
                "aria-pressed",
                String(active)
            );
        });

        if (this.penButton) {
            this.penButton.classList.toggle(
                "active",
                this.isPenActive || this.isSelectActive
            );
        }
    }


    /* =====================================================
       COORDINATES AND RENDERING
    ===================================================== */

    getCurrentPage() {
        return this.annotations.currentPage;
    }


    getCurrentViewport() {
        return this.annotations.getCurrentViewport();
    }


    renderDrawingAnnotations() {
        if (this.renderer) {
            this.renderer.render();
        }
    }


    /* =====================================================
       CLEANUP
    ===================================================== */

    destroyColorPicker() {
        if (!this.colorPicker) {
            return;
        }

        this.colorPicker.destroy();
        this.colorPicker = null;
    }


    destroy() {
        this.closeDrawingMode();

        if (this.interactionManager) {
            this.interactionManager.destroy();
        }

        if (this.selectionManager) {
            this.selectionManager.deselect();
        }

        if (this.penButton) {
            this.penButton.removeEventListener(
                "click",
                this.handlePenButtonClick
            );
        }
        this.stopThicknessChange(); 
        this.destroyColorPicker();

        if (this.toolbar) {
            this.toolbar.remove();
            this.toolbar = null;
        }
    }
}
