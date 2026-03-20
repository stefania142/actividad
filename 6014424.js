const canvas = document.getElementById('myCanvas');
const ctx    = canvas.getContext('2d');
const MARGIN = 40; // espacio para los ejes
const PSIZE  = 2;  // tamaño del píxel en pantalla

// Dibuja un cuadrado de lado `size` centrado en (x, y) del canvas.
// Representa un píxel en la pantalla raster.
function drawPoint(ctx, x, y, size) {
    ctx.fillRect(
        Math.round(x) - size / 2,
        Math.round(y) - size / 2,
        size,
        size
    );
}

// Convierte coordenadas canvas (Y hacia abajo) a cartesianas (Y hacia arriba).
// p1 es un array [x, y] en coordenadas canvas.
function canvasToCartesian(p1, height) {
    return [p1[0], height - p1[1]];
}

// Convierte coordenadas cartesianas a canvas, aplicando el margen de los ejes.
function cartesianToCanvas(cx, cy, height) {
    return [MARGIN + cx, height - MARGIN - cy];
}

// Algoritmo DDA: traza una línea calculando incrementos en punto flotante.
// Divide la recta en `steps = max(|dx|, |dy|)` pasos iguales,
// avanzando xInc y yInc en cada iteración.
// x1,y1,x2,y2 en coordenadas CANVAS.
function drawDDA(x1, y1, x2, y2, size) {
    const dx    = x2 - x1;
    const dy    = y2 - y1;
    const steps = Math.max(Math.abs(dx), Math.abs(dy));

    if (steps === 0) { drawPoint(ctx, x1, y1, size); return; }

    const xInc = dx / steps;
    const yInc = dy / steps;
    let x = x1, y = y1;

    for (let i = 0; i <= steps; i++) {
        drawPoint(ctx, Math.round(x), Math.round(y), size);
        x += xInc;
        y += yInc;
    }
}

// Algoritmo de Bresenham: traza una línea usando solo aritmética entera.
// Mantiene una variable de decisión `d` para determinar en cada paso
// si el siguiente píxel avanza en diagonal o solo en el eje principal.
// Maneja las 8 octantes con los signos sx, sy y el flag `swapped`.
// x0,y0,x1,y1 en coordenadas CANVAS.
function drawBresenham(x0, y0, x1, y1, size) {
    let dx = Math.abs(x1 - x0);
    let dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;

    // Si la pendiente > 1, se intercambian los ejes para iterar siempre por el mayor
    let swapped = false;
    if (dy > dx) { [dx, dy] = [dy, dx]; swapped = true; }

    let d = 2 * dy - dx; // variable de decisión inicial
    let x = x0, y = y0;

    for (let i = 0; i <= dx; i++) {
        drawPoint(ctx, x, y, size);
        if (d >= 0) {
            // Error acumulado supera el umbral: avanzar en eje secundario
            if (swapped) x += sx; else y += sy;
            d -= 2 * dx;
        }
        // Avance obligatorio en el eje principal
        if (swapped) y += sy; else x += sx;
        d += 2 * dy;
    }
}

// Convierte los extremos de cartesiano a canvas y llama a DDA o Bresenham.
// x1,y1,x2,y2 en coordenadas CARTESIANAS.
function drawLine(x1, y1, x2, y2, size, method) {
    const H = canvas.height;
    const [cx1, cy1] = cartesianToCanvas(x1, y1, H);
    const [cx2, cy2] = cartesianToCanvas(x2, y2, H);

    if (method === 'DDA') {
        drawDDA(cx1, cy1, cx2, cy2, size);
    } else {
        drawBresenham(cx1, cy1, cx2, cy2, size);
    }
}

// Dibuja los ejes X e Y con flechas, números y cuadrícula de referencia.
function drawAxes() {
    const W = canvas.width;
    const H = canvas.height;
    const tickStep = 50;
    
    for (let v = 0; v <= W - MARGIN; v += tickStep) {
        const sx = MARGIN + v;
        ctx.beginPath(); ctx.moveTo(sx, H - MARGIN); ctx.lineTo(sx, 8); ctx.stroke();
        ctx.fillText(v, sx, H - MARGIN + 13);
    }
    ctx.textAlign = 'right';
    for (let v = 0; v <= H - MARGIN; v += tickStep) {
        const sy = H - MARGIN - v;
        ctx.beginPath(); ctx.moveTo(MARGIN, sy); ctx.lineTo(W - 8, sy); ctx.stroke();
        ctx.fillText(v, MARGIN - 5, sy + 4);
    }

}

// Determina si tres puntos forman un triángulo.
// Calcula el área con el producto vectorial 2D:
//   Area = |(x2-x1)*(y3-y1) - (x3-x1)*(y2-y1)| / 2
// Si el área es 0, los puntos son colineales y no forman triángulo.
function isTriangle(A, B, C) {
    const EPS = 1e-9;
    const AB  = Math.hypot(B.x-A.x, B.y-A.y);
    const BC  = Math.hypot(C.x-B.x, C.y-B.y);
    const CA  = Math.hypot(A.x-C.x, A.y-C.y);

    if (AB < EPS || BC < EPS || CA < EPS)
        return { esTriangulo: false, area: 0, razon: 'Dos o más puntos son coincidentes.' };

    const cross = (B.x-A.x)*(C.y-A.y) - (C.x-A.x)*(B.y-A.y);
    if (Math.abs(cross) < EPS)
        return { esTriangulo: false, area: 0, razon: 'Los tres puntos son colineales (misma recta).' };

    return { esTriangulo: true, area: Math.abs(cross) / 2, razon: '' };
}

// Dibuja los tres lados del triángulo y etiqueta cada vértice con sus coordenadas.
function drawTriangle(A, B, C, method) {
    const H = canvas.height;

    drawLine(A.x, A.y, B.x, B.y, PSIZE, method);
    drawLine(B.x, B.y, C.x, C.y, PSIZE, method);
    drawLine(C.x, C.y, A.x, A.y, PSIZE, method);

    [{ p: A, label: 'A' }, { p: B, label: 'B' }, { p: C, label: 'C' }]
    .forEach(({ p, label }) => {
        const [sx, sy] = cartesianToCanvas(p.x, p.y, H);
        
        drawPoint(ctx, sx, sy, 7);
   
        ctx.textAlign = 'left';
        ctx.fillText(`${label}(${p.x},${p.y})`, sx + 6, sy - 6);
    });
}

// Lee las coordenadas del HTML, verifica si forman triángulo,
// dibuja los segmentos y muestra el resultado en pantalla.
function run() {
    const A = { x: parseFloat(document.getElementById('x1').value),
                y: parseFloat(document.getElementById('y1').value) };
    const B = { x: parseFloat(document.getElementById('x2').value),
                y: parseFloat(document.getElementById('y2').value) };
    const C = { x: parseFloat(document.getElementById('x3').value),
                y: parseFloat(document.getElementById('y3').value) };

    const metodo = document.getElementById('algoritmo').value;
    const msgEl  = document.getElementById('mensaje');

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawAxes();

    const resultado = isTriangle(A, B, C);
    ctx.fillStyle = 'black';
    drawTriangle(A, B, C, metodo);

    if (resultado.esTriangulo) {
        msgEl.textContent = `✔ Los puntos SÍ forman un triángulo. `;
    } else {
        msgEl.textContent = `✘ Los puntos NO forman un triángulo. `;
    }
}

window.addEventListener('load', () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawAxes();
});