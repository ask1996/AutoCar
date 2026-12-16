// Entry point, loaded last. Every app/*.js script before it only declares
// functions and constants; this file creates the starting state and starts
// the animation loop.

let cars=generateCars(getPopulationSize());
let bestCar=cars[0];
applyBrain(cars);

renderCustomPresets();

// Declared before the traffic: buildTraffic reads the generation number
// (for per-generation roads) while the page is still loading.
const genStats=new GenerationStats();
let traffic=buildTraffic();

let generationEnded=false;

let currentRunFrames=[];
let lastRunFrames=null;
let replaying=false;
let replayPaused=false;
let replayIndex=0;
// Selected car in the replay, by rank at the current tick: -1 = leader,
// i >= 0 = frame.pack[i]. Rank, not identity, because the pack is re-sorted
// every tick, so stepping frames keeps following "the 3rd-place car".
let selectedGhost=null;
// P freezes the live simulation (not the replay, which has its own pause).
let trainingPaused=false;

// Simulation steps since the current generation started.
let generationFrame=0;

// Mutation rate auto-evolve actually used for the current generation; it
// differs from the slider when adaptive mutation has boosted it.
let effectiveMutationRate=null;

let hallOfFame=loadHallOfFame();

animate();

function animate(time){
    if(replaying){
        drawReplayFrame();
        requestAnimationFrame(animate);
        return;
    }

    if(!trainingPaused){
        // Fast-forward: physics, recording and evolution all run per step;
        // only the drawing below is once per frame.
        const steps=getSimSpeed();
        for(let i=0;i<steps;i++){
            stepSimulation();
        }
    }

    clearCanvases();

    carCtx.save();
    carCtx.translate(0,-bestCar.y+carCanvas.height*0.7);
    road.draw(carCtx);
    for(let i=0;i<traffic.length;i++){
        traffic[i].draw(carCtx,"red");
    }
    carCtx.globalAlpha=0.2;
    for(let i=0;i<cars.length;i++){
        cars[i].draw(carCtx,"blue");
    }
    carCtx.globalAlpha=1;
    bestCar.draw(carCtx,"blue",true);
    carCtx.restore();

    drawHUD(time);

    networkCtx.lineDashOffset=-time/50;
    Visualizer.drawNetwork(networkCtx,bestCar.brain);
    genStats.draw(networkCtx);

    requestAnimationFrame(animate);
}
