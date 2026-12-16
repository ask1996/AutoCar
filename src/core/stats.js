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

    // Drawing lives in src/ui/statsChart.js.
    draw(ctx) {
        drawStatsChart(ctx, this.history);
    }
}
