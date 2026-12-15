class GenerationStats {
    // Generations kept in localStorage and shown as bars in the chart.
    static MAX_HISTORY = 30;
    // Generations averaged by the chart's trend line.
    static TREND_WINDOW = 5;

    constructor() {
        this.history = GenerationStats.#loadHistory();
        // The history is capped, so its length is not the generation count;
        // continue from the last recorded generation number instead.
        const last = this.history[this.history.length - 1];
        this.generation = last && Number.isFinite(last.gen) ? last.gen : this.history.length;
        this.sessionBest = 0;
        this._recorded = false;
    }

    static #loadHistory() {
        try {
            const saved = JSON.parse(localStorage.getItem("genStats"));
            return Array.isArray(saved) ? saved : [];
        } catch (err) {
            return [];
        }
    }

    // Best, mean and median of one generation's distances, rounded to whole
    // pixels. Empty input gives zeros.
    static summarize(distances) {
        const values = distances.filter(Number.isFinite).slice().sort((a, b) => a - b);
        if (values.length === 0) return { best: 0, mean: 0, median: 0 };
        const mid = Math.floor(values.length / 2);
        const median = values.length % 2
            ? values[mid]
            : (values[mid - 1] + values[mid]) / 2;
        const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
        return {
            best: Math.round(values[values.length - 1]),
            mean: Math.round(mean),
            median: Math.round(median),
        };
    }

    // How a generation's cars finished: crashed, stalled or timed out.
    static countOutcomes(cars) {
        const outcomes = { crashed: 0, stalled: 0, timeout: 0 };
        for (const car of cars) {
            if (car.retiredBy === "stalled") outcomes.stalled++;
            else if (car.retiredBy === "timeout") outcomes.timeout++;
            else if (car.damaged) outcomes.crashed++;
        }
        return outcomes;
    }

    // Trailing moving average: element i is the mean of values[i-window+1..i]
    // (fewer at the start). Same length as the input.
    static movingAverage(values, window) {
        if (!(window >= 1)) throw new Error("window must be at least 1");
        const out = [];
        let sum = 0;
        for (let i = 0; i < values.length; i++) {
            sum += values[i];
            if (i >= window) sum -= values[i - window];
            out.push(sum / Math.min(i + 1, window));
        }
        return out;
    }

    // History as CSV, one row per generation. Fields an entry does not have
    // (older entries only store gen and distance) are left empty.
    static toCSV(history) {
        const columns = ["gen", "best", "mean", "median", "crashed", "stalled", "timeout", "diversity"];
        const cell = value => (value === undefined || value === null ? "" : String(value));
        const rows = history.map(entry => {
            const outcomes = entry.outcomes || {};
            return [
                entry.gen, entry.distance, entry.mean, entry.median,
                outcomes.crashed, outcomes.stalled, outcomes.timeout, entry.diversity,
            ].map(cell).join(",");
        });
        return [columns.join(","), ...rows].join("\n") + "\n";
    }

    trackDistance(distance) {
        if (distance > this.sessionBest) {
            this.sessionBest = distance;
        }
    }

    // details (optional): { distances: number[], outcomes: {...},
    // diversity: number } for the
    // whole population. Without it only the leader's distance is stored,
    // which is also all that entries from older versions contain.
    recordGeneration(details) {
        if (this._recorded) return;
        this._recorded = true;
        this.generation++;
        const entry = {
            gen: this.generation,
            distance: Math.round(this.sessionBest)
        };
        if (details && Array.isArray(details.distances)) {
            const summary = GenerationStats.summarize(details.distances);
            entry.distance = Math.max(entry.distance, summary.best);
            entry.mean = summary.mean;
            entry.median = summary.median;
        }
        if (details && details.outcomes) {
            entry.outcomes = { ...details.outcomes };
        }
        if (details && Number.isFinite(details.diversity)) {
            entry.diversity = Math.round(details.diversity * 1000) / 1000;
        }
        this.history.push(entry);
        while (this.history.length > GenerationStats.MAX_HISTORY) {
            this.history.shift();
        }
        localStorage.setItem("genStats", JSON.stringify(this.history));
    }

    clearHistory() {
        this.history = [];
        this.generation = 0;
        this.sessionBest = 0;
        this._recorded = false;
        localStorage.removeItem("genStats");
    }

    draw(ctx) {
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

        const maxDist = this.history.length > 0
            ? Math.max(...this.history.map(h => h.distance), 1)
            : 1;

        ctx.fillStyle = "#00e676";
        ctx.font = "11px monospace";
        ctx.textAlign = "right";
        ctx.fillText(`Best: ${maxDist}px`, chartW - padding, top + 14);

        if (this.history.length === 0) {
            ctx.fillStyle = "#555";
            ctx.font = "11px monospace";
            ctx.textAlign = "center";
            ctx.fillText("No generations recorded yet", chartW / 2, top + chartH / 2 + 10);
            return;
        }

        const barAreaTop = top + 22;
        const barAreaH = chartH - 34;
        const visible = this.history.slice(-GenerationStats.MAX_HISTORY);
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
}
