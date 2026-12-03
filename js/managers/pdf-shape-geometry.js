
export class PdfShapeGeometry {

    static normalizeBounds(start, end) {
        return {
            x1: Math.min(start.x, end.x),
            y1: Math.min(start.y, end.y),
            x2: Math.max(start.x, end.x),
            y2: Math.max(start.y, end.y)
        };
    }

    static createPoints(type, bounds) {
        const { x1, y1, x2, y2 } = bounds;

        const width = x2 - x1;
        const height = y2 - y1;

        const centerX = (x1 + x2) / 2;
        const centerY = (y1 + y2) / 2;

        const points = [];

        if (type === "line") {
            return [
                { x: x1, y: y1 },
                { x: x2, y: y2 }
            ];
        }

        if (type === "arrow") {
            const dx = x2 - x1;
            const dy = y2 - y1;
            const angle = Math.atan2(dy, dx);

            const headLength = Math.min(
                Math.hypot(dx, dy) * 0.25,
                14
            );

            const leftAngle = angle + Math.PI * 0.82;
            const rightAngle = angle - Math.PI * 0.82;

            return [
                { x: x1, y: y1 },
                { x: x2, y: y2 },
                {
                    x: x2 + Math.cos(leftAngle) * headLength,
                    y: y2 + Math.sin(leftAngle) * headLength
                },
                { x: x2, y: y2 },
                {
                    x: x2 + Math.cos(rightAngle) * headLength,
                    y: y2 + Math.sin(rightAngle) * headLength
                }
            ];
        }

        if (type === "triangle") {
            return [
                { x: centerX, y: y1 },
                { x: x2, y: y2 },
                { x: x1, y: y2 },
                { x: centerX, y: y1 }
            ];
        }

        if (type === "rightTriangle") {
            return [
                { x: x1, y: y1 },
                { x: x1, y: y2 },
                { x: x2, y: y2 },
                { x: x1, y: y1 }
            ];
        }

        if (type === "diamond") {
            return [
                { x: centerX, y: y1 },
                { x: x2, y: centerY },
                { x: centerX, y: y2 },
                { x: x1, y: centerY },
                { x: centerX, y: y1 }
            ];
        }

        if (type === "star") {
            for (let index = 0; index < 10; index++) {
                const angle = -Math.PI / 2 +
                    index * Math.PI / 5;

                const radius = index % 2 === 0 ? 1 : 0.42;

                points.push({
                    x: centerX +
                        Math.cos(angle) * width * 0.5 * radius,
                    y: centerY +
                        Math.sin(angle) * height * 0.5 * radius
                });
            }

            points.push(points[0]);
            return points;
        }

        if (type === "ellipse") {
            for (let index = 0; index <= 48; index++) {
                const angle = Math.PI * 2 * index / 48;

                points.push({
                    x: centerX + Math.cos(angle) * width / 2,
                    y: centerY + Math.sin(angle) * height / 2
                });
            }

            return points;
        }

        if (type === "roundedRectangle") {
            const radius = Math.min(width, height) * 0.16;

            const corners = [
                [x2 - radius, y1 + radius, -Math.PI / 2],
                [x2 - radius, y2 - radius, 0],
                [x1 + radius, y2 - radius, Math.PI / 2],
                [x1 + radius, y1 + radius, Math.PI]
            ];

            corners.forEach(([cx, cy, startAngle]) => {
                for (let index = 0; index <= 8; index++) {
                    const angle = startAngle +
                        Math.PI / 2 * (index / 8);

                    points.push({
                        x: cx + Math.cos(angle) * radius,
                        y: cy + Math.sin(angle) * radius
                    });
                }
            });

            points.push(points[0]);
            return points;
        }

        return [
            { x: x1, y: y1 },
            { x: x2, y: y1 },
            { x: x2, y: y2 },
            { x: x1, y: y2 },
            { x: x1, y: y1 }
        ];
    }

    static getCenter(points) {
        const xs = points.map(point => point.x);
        const ys = points.map(point => point.y);

        return {
            x: (Math.min(...xs) + Math.max(...xs)) / 2,
            y: (Math.min(...ys) + Math.max(...ys)) / 2
        };
    }

    static rotatePoint(point, center, angle) {
        const radians = angle * Math.PI / 180;
        const dx = point.x - center.x;
        const dy = point.y - center.y;

        return {
            x: center.x +
                dx * Math.cos(radians) -
                dy * Math.sin(radians),

            y: center.y +
                dx * Math.sin(radians) +
                dy * Math.cos(radians)
        };
    }

    static rotatePoints(points, angle) {
        if (!angle || !points.length) {
            return points.map(point => ({ ...point }));
        }

        const center = this.getCenter(points);

        return points.map(point =>
            this.rotatePoint(point, center, angle)
        );
    }

    static isClosed(type) {
        return !["line", "arrow"].includes(type);
    }
}
