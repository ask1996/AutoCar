// Auto-evolve: breeding the next generation and the hall of fame.

function loadHallOfFame(){
    const reference=cars[0].brain;
    return HallOfFame.fromJSON(
        readStoredJSON("hallOfFame",[]),
        HALL_OF_FAME_SIZE,
        brain=>isCompatibleBrain(brain,reference)
    );
}

function nextMutationRate(){
    const base=getMutationRate();
    if(!isAdaptiveMutation()) return base;
    return Genetics.adaptiveMutationRate(base,Genetics.stagnation(genStats.history));
}

// Called when every car has crashed or stalled with auto-evolve on: rank
// the cars, keep the best brain if it is a new record, and start the next
// generation from bred children instead of mutated copies of one brain.
function evolveNextGeneration(){
    const entries=cars.map(car=>({
        brain:car.brain,
        fitness:Genetics.fitnessOf(car,START_Y),
    }));
    const ranked=Genetics.rank(entries);
    const best=ranked[0];
    if(keepIfBest(best.brain,best.fitness)){
        showToast("New best: "+Math.round(best.fitness)+"px. Saved.");
    }
    let hallChanged=false;
    for(const entry of ranked.slice(0,HALL_OF_FAME_CANDIDATES)){
        if(entry.fitness>0 && hallOfFame.add(entry.brain,entry.fitness)) hallChanged=true;
    }
    if(hallChanged){
        localStorage.setItem("hallOfFame",JSON.stringify(hallOfFame.toJSON()));
        updateBestDistanceLabel();
    }
    const count=getPopulationSize();
    const mutationRate=nextMutationRate();
    const brains=Genetics.nextGeneration(entries,{
        count,
        eliteCount:Math.max(1,Math.round(count*ELITE_FRACTION)),
        mutationRate,
    });
    // Re-introduce one hall-of-fame brain in place of the last child,
    // cycling through the hall (skipping #1, usually already an elite).
    if(hallOfFame.length>1 && brains.length>1){
        const index=1+genStats.generation%(hallOfFame.length-1);
        brains[brains.length-1]=hallOfFame.brainAt(index);
    }
    restartSim(brains);
    effectiveMutationRate=mutationRate;
}
