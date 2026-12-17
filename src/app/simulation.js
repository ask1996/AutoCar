// Creating a generation of cars, restarting it and running one tick.

function onPopulationChange(){
    restartSim();
}

// brains: optional list of brains for the new cars (used by auto-evolve).
// Without it the cars start from the saved brain, mutated.
function restartSim(brains){
    cars=generateCars(getPopulationSize());
    if(Array.isArray(brains)){
        cars.forEach((car,i)=>{
            if(brains[i]) car.brain=brains[i];
        });
    }else{
        applyBrain(cars);
    }
    // Traffic keeps driving forward, so without a reset every generation
    // after the first started further and further behind it.
    traffic=buildTraffic();
    bestCar=cars[0];
    generationEnded=false;
    generationFrame=0;
    trainingPaused=false;
    genStats._recorded=false;
    genStats.sessionBest=0;
    currentRunFrames=[];
    replaying=false;
    replayPaused=false;
    replayIndex=0;
    selectedGhost=null;
    // These cars used the slider's rate, so the HUD must stop showing the
    // boosted rate of the last auto-evolved generation. Auto-evolve sets
    // it again right after calling restartSim.
    effectiveMutationRate=null;
}

function generateCars(N){
    const cars=[];
    for(let i=0;i<N;i++){
        cars.push(new Car(road.getLaneCenter(1),START_Y,CAR_WIDTH,CAR_HEIGHT,"AI"));
    }
    return cars;
}

// One tick of training: move every car, pick the leader, record the frame
// and end the generation once every car has crashed.
function stepSimulation(){
    if(trafficGenerator){
        // Keep traffic ahead of the leader and drop rows nobody can reach.
        let rearY=bestCar.y;
        for(const car of cars){
            if(!car.damaged && car.y>rearY) rearY=car.y;
        }
        traffic=trafficGenerator.update(bestCar.y,rearY);
    }
    for(let i=0;i<traffic.length;i++){
        traffic[i].update(road.borders,[]);
    }
    for(let i=0;i<cars.length;i++){
        cars[i].update(road.borders,traffic);
        cars[i].checkStall(STALL_FRAMES);
    }

    // Furthest car = smallest y (the road scrolls upwards).
    bestCar=cars.reduce((best,c)=>c.y<best.y?c:best,cars[0]);

    const dist=Math.max(0,START_Y-bestCar.y);
    genStats.trackDistance(dist);

    if(!generationEnded){
        currentRunFrames.push({
            x:bestCar.x,y:bestCar.y,angle:bestCar.angle,
            pack:capturePack(cars,bestCar,getReplayPackSize()),
            traffic:captureTraffic(traffic,bestCar)
        });
    }

    if(!generationEnded){
        generationFrame++;
        if(generationFrame>=MAX_GENERATION_FRAMES){
            cars.forEach(car=>{
                if(!car.damaged) car.retire("timeout");
            });
        }
    }

    if(!generationEnded && cars.every(c=>c.damaged)){
        generationEnded=true;
        genStats.recordGeneration({
            distances:cars.map(car=>Genetics.fitnessOf(car,START_Y)),
            outcomes:GenerationStats.countOutcomes(cars),
            diversity:Genetics.diversity(cars.map(car=>car.brain),{samples:100}),
        });
        lastRunFrames=currentRunFrames;
        renderHallOfFamePanel();
        const replayBtn=document.getElementById("replayBtn");
        if(replayBtn) replayBtn.disabled=false;
        const scrub=document.getElementById("replayScrub");
        if(scrub){
            scrub.max=lastRunFrames.length-1;
            scrub.value=0;
            scrub.disabled=false;
        }
        if(isAutoEvolve()){
            evolveNextGeneration();
        }
    }
}

function toggleTrainingPause(){
    trainingPaused=!trainingPaused;
}
