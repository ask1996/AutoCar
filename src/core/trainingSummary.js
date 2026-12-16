// A short account of how training is going, from the generation history
// that GenerationStats keeps ({ gen, distance, mean? } entries, oldest
// first): the best distance and when it was set, recent progress, and how
// long the best has stood. Shown above the hall of fame list.
class TrainingSummary{
    // window: how many recent generations "recent gain" looks back over.
    static of(history,window=10){
        const entries=Array.isArray(history)
            ? history.filter(e=>e && Number.isFinite(e.distance))
            : [];
        if(entries.length===0){
            return {generations:0,best:0,bestGen:null,recentGain:0,recentGenerations:0,perGeneration:0,stagnant:0,latestMean:null};
        }
        let best=entries[0];
        for(const entry of entries){
            if(entry.distance>best.distance) best=entry;
        }
        const recent=entries.slice(-Math.max(1,window));
        const first=recent[0].distance;
        const last=recent[recent.length-1].distance;
        const steps=recent.length-1;
        const latest=entries[entries.length-1];
        return {
            generations:entries.length,
            best:Math.round(best.distance),
            bestGen:Number.isFinite(best.gen) ? best.gen : null,
            recentGain:Math.round(last-first),
            recentGenerations:recent.length,
            perGeneration:steps>0 ? Math.round((last-first)/steps) : 0,
            stagnant:Genetics.stagnation(entries),
            latestMean:Number.isFinite(latest.mean) ? Math.round(latest.mean) : null,
        };
    }

    // One line of text, for example
    // "Best 3400px (gen 12) · +250px over 10 gens · stuck 3".
    static describe(summary){
        if(summary.generations===0) return "No generations recorded yet";
        const parts=["Best "+summary.best+"px"+(summary.bestGen!==null ? " (gen "+summary.bestGen+")" : "")];
        if(summary.generations>1){
            const sign=summary.recentGain>=0 ? "+" : "";
            parts.push(sign+summary.recentGain+"px over "+summary.recentGenerations+" gens");
        }
        if(summary.stagnant>0) parts.push("stuck "+summary.stagnant);
        return parts.join(" · ");
    }
}
