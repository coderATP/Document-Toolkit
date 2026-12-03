
export class PdfDrawingRenderer {

    constructor(drawingManager) {
        this.manager = drawingManager;
        this.layer = drawingManager.layer;
    }


    createSvg() {
        return document.createElementNS(
            "http://www.w3.org/2000/svg",
            "svg"
        );
    }


    createPath(pathData, color, width) {
        const path = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "path"
        );

        path.setAttribute("d", pathData);
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", color);
        path.setAttribute("stroke-width", String(width));
        path.setAttribute("stroke-linecap", "round");
        path.setAttribute("stroke-linejoin", "round");

        return path;
    }


    createPathData(points, viewport) {
        return points.map((point, index) => {
            const screenPoint =
                viewport.convertToViewportPoint(
                    point.x,
                    point.y
                );

            return (
                (index === 0 ? "M" : "L") +
                screenPoint[0] +
                " " +
                screenPoint[1]
            );
        }).join(" ");
    }


   

createEndpoint(x, y) {
    const circle = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "circle"
    );

    circle.setAttribute("cx", x);
    circle.setAttribute("cy", y);
    circle.setAttribute("r", "3.5");

    circle.setAttribute("fill", "#FFFFFF");
    circle.setAttribute(
        "stroke",
        "rgba(75, 85, 99, 0.75)"
    );

    circle.setAttribute("stroke-width", "1.2");

    circle.classList.add(
        "drawing-selection-handle"
    );

    return circle;
}



  
createSelectionOverlay(svg, points, pathData, strokeWidth, viewport) {
    if (!points || points.length === 0) {
        return;
    }

    const contour = this.createPath(
        pathData,
        "rgba(75, 85, 99, 0.48)",
        strokeWidth + 2
    );

    contour.classList.add(
        "drawing-selection-contour"
    );

    svg.appendChild(contour);

    const firstPoint =
        viewport.convertToViewportPoint(
            points[0].x,
            points[0].y
        );

    const lastPoint =
        viewport.convertToViewportPoint(
            points[points.length - 1].x,
            points[points.length - 1].y
        );

    svg.appendChild(
        this.createEndpoint(
            firstPoint[0],
            firstPoint[1]
        )
    );

    if (points.length > 1) {
        svg.appendChild(
            this.createEndpoint(
                lastPoint[0],
                lastPoint[1]
            )
        );
    }
}



    
render() {
    if (!this.layer) {
        return;
    }

    this.layer
        .querySelectorAll(".pdf-drawing-annotation")
        .forEach(element => element.remove());

    const viewport =
        this.manager.getCurrentViewport();

    const pageNumber =
        this.manager.getCurrentPage();

    if (!viewport || !pageNumber) {
        return;
    }

    const annotations =
        this.manager.annotations.getPageAnnotations(
            pageNumber
        );

    const selection =
        this.manager.selectionManager.selectedDrawing;

    annotations.forEach(annotation => {
        if (
    this.manager.interactionManager?.isDragging &&
    selection &&
    selection.id === annotation.id
) {
    return;
}
        if (
    annotation.type !== "drawing" ||
    annotation.shapeType ||
    !Array.isArray(annotation.points) ||
    annotation.points.length === 0
) {
    return;
}

        const svg = this.createSvg();

        svg.classList.add(
            "pdf-drawing-annotation"
        );

        svg.dataset.id = annotation.id;
        svg.dataset.page = pageNumber;

        Object.assign(svg.style, {
            position: "absolute",
            left: "0",
            top: "0",
            width: "100%",
            height: "100%",
            overflow: "visible",
            pointerEvents: "none",
            zIndex: "2"
        });

        const pathData = this.createPathData(
            annotation.points,
            viewport
        );

        const strokeWidth =
            (annotation.thickness || 3) *
            viewport.scale;

        const isSelected =
            selection &&
            selection.id === annotation.id &&
            selection.pageNumber === pageNumber;

        if (isSelected) {
            svg.classList.add("selected-drawing");

            this.createSelectionOverlay(
                svg,
                annotation.points,
                pathData,
                strokeWidth,
                viewport
            );
        }

        const stroke = this.createPath(
            pathData,
            annotation.color || "#123B78",
            strokeWidth
        );

        stroke.setAttribute(
            "opacity",
            String(annotation.opacity ?? 1)
        );

        stroke.classList.add(
            "drawing-original-stroke"
        );

        svg.appendChild(stroke);

        if (isSelected) {
            const firstPoint =
                viewport.convertToViewportPoint(
                    annotation.points[0].x,
                    annotation.points[0].y
                );

            const lastPoint =
                viewport.convertToViewportPoint(
                    annotation.points[
                        annotation.points.length - 1
                    ].x,
                    annotation.points[
                        annotation.points.length - 1
                    ].y
                );

            svg.appendChild(
                this.createEndpoint(
                    firstPoint[0],
                    firstPoint[1]
                )
            );

            if (annotation.points.length > 1) {
                svg.appendChild(
                    this.createEndpoint(
                        lastPoint[0],
                        lastPoint[1]
                    )
                );
            }
        }

        this.layer.appendChild(svg);
    });
}



    destroy() {
        if (!this.layer) {
            return;
        }

        this.layer
            .querySelectorAll(".pdf-drawing-annotation")
            .forEach(element => element.remove());
    }
}
