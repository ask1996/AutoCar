// Side panel listing the hall of fame: the best brains auto-evolve has
// kept, fittest first, each with a "Use" button that makes it the saved
// brain and restarts from it. A one-line training summary sits on top.

// Display rows for a hall of fame ({ rank, distance, label }).
function hallOfFameRows(hall){
    if(!hall || !Array.isArray(hall.entries)) return [];
    return hall.entries.map((entry,i)=>({
        rank:i+1,
        distance:Math.round(entry.fitness),
        label:"#"+(i+1)+"  "+Math.round(entry.fitness)+"px",
    }));
}

function renderHallOfFamePanel(doc=document){
    const list=doc.getElementById("hallOfFameList");
    const summary=doc.getElementById("trainingSummary");
    if(summary && typeof genStats!=="undefined"){
        summary.textContent=TrainingSummary.describe(TrainingSummary.of(genStats.history));
    }
    if(!list || typeof hallOfFame==="undefined") return;
    list.innerHTML="";
    const rows=hallOfFameRows(hallOfFame);
    if(rows.length===0){
        const empty=doc.createElement("div");
        empty.className="hallOfFameEmpty";
        empty.textContent="Empty. Auto-evolve fills it with the best brains.";
        list.appendChild(empty);
        return;
    }
    for(const row of rows){
        const item=doc.createElement("div");
        item.className="hallOfFameRow";
        const label=doc.createElement("span");
        label.textContent=row.label;
        const use=doc.createElement("button");
        use.textContent="Use";
        use.title="Make this the saved brain and restart from it";
        use.onclick=()=>useHallOfFameBrain(row.rank-1);
        item.appendChild(label);
        item.appendChild(use);
        list.appendChild(item);
    }
}

// Saves the brain at `index` as the best brain and restarts from it. The
// saved distance becomes that entry's distance, so a later, better run
// still replaces it.
function useHallOfFameBrain(index){
    const brain=hallOfFame.brainAt(index);
    if(!brain) return false;
    const entry=hallOfFame.entries[index];
    localStorage.setItem("bestBrain",JSON.stringify(brain));
    localStorage.setItem("bestDistance",String(Math.round(entry.fitness)));
    restartSim();
    updateBestDistanceLabel();
    showToast("Restarted from hall of fame #"+(index+1)+" ("+Math.round(entry.fitness)+"px).");
    return true;
}
