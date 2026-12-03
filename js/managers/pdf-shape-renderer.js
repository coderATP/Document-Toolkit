
import { PdfShapeGeometry } from "./pdf-shape-geometry.js";

export class PdfShapeRenderer {

    constructor(manager) {
        this.manager = manager;
        this.layer = manager.layer;
    }

    createSvg() {
        return document.createElementNS(
            "http://www.w3.org/2000/svg",
            "svg"
        );
    }

    clear() {
        this.layer
            ?.querySelectorAll(".pdf-shape-annotation")
            .forEach(element => element.remove());
    }

    createPathData(points, viewport, closed) {
        if (!points?.length) {
            return "";
        }

        const path = points.map((point, index) => {
            const screen = viewport.convertToViewportPoint(
                point.x,
                point.y
            );

            return `${index === 0 ? "M" : "L"} ${screen[0]} ${screen[1]}`;
        }).join(" ");

        return closed ? `${path} Z` : path;
    }

    createShapeSvg(annotation, viewport) {
        const svg = this.createSvg();

        svg.classList.add("pdf-shape-annotation");
        svg.dataset.id = annotation.id;
        svg.dataset.page = annotation.pageNumber;

        Object.assign(svg.style, {
            position: "absolute",
            left: "0",
            top: "0",
            width: "100%",
            height: "100%",
            overflow: "visible",
            pointerEvents: "none",
            zIndex: "3"
        });

        const closed = PdfShapeGeometry.isClosed(
            annotation.shapeType
        );

        const points = PdfShapeGeometry.rotatePoints(
            annotation.points,
            Number(annotation.rotation) || 0
        );

        const pathData = this.createPathData(
            points,
            viewport,
            closed
        );

        const path = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "path"
        );

        path.setAttribute("d", pathData);
        path.setAttribute(
            "fill",
            closed && annotation.fillColor
                ? annotation.fillColor
                : "none"
        );
        path.setAttribute(
            "fill-opacity",
            String(annotation.fillOpacity ?? 1)
        );
        path.setAttribute(
            "stroke",
            annotation.color || "#123B78"
        );
        path.setAttribute(
            "stroke-width",
            String(
                Math.max(
                    0.5,
                    Number(annotation.thickness) || 2
                ) * viewport.scale
            )
        );
        path.setAttribute("stroke-linecap", "round");
        path.setAttribute("stroke-linejoin", "round");
        path.setAttribute(
            "opacity",
            String(annotation.opacity ?? 1)
        );

        path.classList.add("pdf-shape-visible-path");
        svg.appendChild(path);

        const hitArea = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "path"
        );

        hitArea.setAttribute("d", pathData);
        hitArea.setAttribute(
            "fill",
            closed ? "transparent" : "none"
        );
        hitArea.setAttribute("stroke", "transparent");
        hitArea.setAttribute(
            "stroke-width",
            String(
                Math.max(
                    18,
                    (annotation.thickness || 2) * viewport.scale + 14
                )
            )
        );
        hitArea.setAttribute("pointer-events", "all");
        hitArea.classList.add("pdf-shape-hit-area");
        hitArea.dataset.id = annotation.id;

        svg.appendChild(hitArea);

        return svg;
    }

    render() {
        this.clear();

        const viewport = this.manager.app.renderer.currentViewport;
        const pageNumber = this.manager.app.document.currentPage;

        if (!viewport || !pageNumber) {
            return;
        }

        const annotations =
            this.manager.annotations.getPageAnnotations(pageNumber);

        annotations.forEach(annotation => {
            if (
                annotation.type !== "drawing" ||
                !annotation.shapeType ||
                !Array.isArray(annotation.points) ||
                annotation.points.length < 2
            ) {
                return;
            }

            this.layer.appendChild(
                this.createShapeSvg(annotation, viewport)
            );
        });
    }

    destroy() {
        this.clear();
    }
}
