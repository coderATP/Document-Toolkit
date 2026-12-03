
export class PdfDrawingSelectionManager {

    constructor(drawingManager) {
        this.manager = drawingManager;
        this.selectedDrawing = null;
    }


    hasSelection() {
        return this.selectedDrawing !== null;
    }


    selectAt(point) {
    const manager = this.manager;

    const pageNumber = manager.getCurrentPage();
    const viewport = manager.getCurrentViewport();

    if (!pageNumber || !viewport) {
        return;
    }

    const drawings =
        manager.annotations
            .getPageAnnotations(pageNumber)
            .filter(annotation => {
                return (
                    annotation.type === "drawing" &&
                    !annotation.shapeType &&
                    Array.isArray(annotation.points) &&
                    annotation.points.length > 0
                );
            });

    let selected = null;
    let nearestDistance = Infinity;

    for (let i = drawings.length - 1; i >= 0; i--) {
        const annotation = drawings[i];

        const tolerance =
            10 / viewport.scale +
            (annotation.thickness || 0) / 2;

        const distance =
            manager.interactionManager.distanceToStroke(
                point,
                annotation.points
            );

        if (
            distance <= tolerance &&
            distance < nearestDistance
        ) {
            selected = annotation;
            nearestDistance = distance;
        }
    }

    if (!selected) {
        this.deselect();
        return;
    }

    this.selectedDrawing = {
        id: selected.id,
        pageNumber
    };

    manager.selectedDrawing = this.selectedDrawing;

    manager.color = selected.color || "#123B78";

    manager.thickness = Math.round(
        (selected.thickness || 3) *
        viewport.scale * 10
    ) / 10;

    if (manager.colorPicker) {
        manager.colorPicker.setColor(manager.color);
    }

    manager.updateThicknessDisplay();
    manager.updateToolbarState();

    manager.renderDrawingAnnotations();

    manager.toolbarManager.showMode("drawing-tools");
} 


    getSelectedAnnotation() {
    if (!this.selectedDrawing) {
        return null;
    }
    
    const annotation =
        this.manager.annotations.findAnnotation(
            this.selectedDrawing.id
        );
    
    if (
        !annotation ||
        annotation.type !== "drawing" ||
        annotation.shapeType
    ) {
        return null;
    }
    
    return annotation;
}


    update(changes) {
        if (!this.selectedDrawing) {
            return false;
        }

        const annotation = this.getSelectedAnnotation();

        if (!annotation) {
            this.deselect();
            return false;
        }

        Object.assign(annotation, changes);

        this.manager.renderDrawingAnnotations();

        return true;
    }


    clearIfMatches(annotationId) {
        if (
            this.selectedDrawing &&
            this.selectedDrawing.id === annotationId
        ) {
            this.deselect();
        }
    }


    deselect() {
        this.selectedDrawing = null;
        this.manager.selectedDrawing = null;

        if (this.manager.renderer) {
            this.manager.renderDrawingAnnotations();
        }

        this.manager.updateToolbarState();
    }


    destroy() {
        this.deselect();
    }
}
