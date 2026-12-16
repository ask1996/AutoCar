// The distance-per-generation chart drawn at the bottom of the network
// canvas: one bar per generation (best distance), a white tick at the
// population mean and an orange moving-average trend line.
function drawStatsChart(ctx, history) {
    const canvas = ctx.canvas;
    const chartH = 110;
    const chartW = canvas.width;
    const top = canvas.height - chartH;
    const padding = 10;

    ctx.fillStyle = "rgba(0,0,0,0.75)";
    ctx.fillRect(0, top, chartW, chartH);

    ctx.fillStyle = "#aaa";
    ctx.font = "11px monospace";
    ctx.textAlign = "left";
    ctx.fillText("Best / mean / trend", padding, top + 14);

    const maxDist = history.length > 0
        ? Math.max(...history.map(h => h.distance), 1)
        : 1;

    ctx.fillStyle = "#00e676";
    ctx.font = "11px monospace";
    ctx.textAlign = "right";
    ctx.fillText(`Best: ${maxDist}px`, chartW - padding, top + 14);

    if (history.length === 0) {
        ctx.fillStyle = "#555";
        ctx.font = "11px monospace";
        ctx.textAlign = "center";
        ctx.fillText("No generations recorded yet", chartW / 2, top + chartH / 2 + 10);
        return;
    }

    const barAreaTop = top + 22;
    const barAreaH = chartH - 34;
    const visible = history.slice(-GenerationStats.MAX_HISTORY);
    const barW = Math.max(4, Math.floor((chartW - padding * 2) / visible.length) - 2);

    const barX = i => padding + i * (barW + 2) + barW / 2;
    const valueY = v => barAreaTop + barAreaH - (v / maxDist) * barAreaH;

    visible.forEach((entry, i) => {
        const barH = Math.max(1, (entry.distance / maxDist) * barAreaH);
        const x = padding + i * (barW + 2);
        const y = barAreaTop + barAreaH - barH;
        const isLast = i === visible.length - 1;

        if (isLast) {
            ctx.fillStyle = "#00e676";
        } else {
            const alpha = 0.35 + 0.45 * (i / visible.length);
            ctx.fillStyle = `rgba(80, 160, 80, ${alpha})`;
        }
        ctx.fillRect(x, y, barW, barH);

        // White tick at the population mean, when it was recorded.
        if (Number.isFinite(entry.mean)) {
            const meanY = barAreaTop + barAreaH - (entry.mean / maxDist) * barAreaH;
            ctx.fillStyle = "rgba(255,255,255,0.85)";
            ctx.fillRect(x, Math.round(meanY) - 1, barW, 2);
        }

        if (isLast || visible.length <= 10) {
            ctx.fillStyle = isLast ? "#fff" : "#888";
            ctx.font = "9px monospace";
            ctx.textAlign = "center";
            ctx.fillText(entry.gen, x + barW / 2, barAreaTop + barAreaH + 11);
        }
    });

    // Orange trend line: moving average of the best distance.
    if (visible.length >= 2) {
        const trend = GenerationStats.movingAverage(
            visible.map(e => e.distance), GenerationStats.TREND_WINDOW
        );
        ctx.strokeStyle = "#ffab40";
        ctx.lineWidth = 2;
        ctx.beginPath();
        trend.forEach((v, i) => {
            if (i === 0) ctx.moveTo(barX(i), valueY(v));
            else ctx.lineTo(barX(i), valueY(v));
        });
        ctx.stroke();
    }
}
