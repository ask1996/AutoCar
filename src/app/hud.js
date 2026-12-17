// The heads-up display drawn over the live simulation.

// How a finished generation ended, from GenerationStats.countOutcomes:
// any car still driving at the time limit means time ran out; otherwise
// every car crashed, every car stalled, or a mix of both.
function generationEndLabel(outcomes){
    if(outcomes.timeout>0) return "Time's up";
    if(outcomes.crashed===0 && outcomes.stalled>0) return "All stalled";
    if(outcomes.stalled===0) return "All crashed";
    return "All out";
}

function drawHUD(time){
    const alive=cars.filter(c=>!c.damaged).length;
    const dist=Math.max(0,Math.round(START_Y-bestCar.y));
    const gen=genStats.generation+(generationEnded?0:1);

    // The box grows to fit the end-of-generation line.
    const boxHeight=generationEnded?98:80;

    carCtx.save();
    carCtx.fillStyle="rgba(0,0,0,0.55)";
    carCtx.fillRect(5,5,190,boxHeight);

    carCtx.font="bold 12px monospace";
    carCtx.fillStyle="#00e676";
    carCtx.fillText("Gen "+gen,12,22);
    const secondsLeft=Math.ceil((MAX_GENERATION_FRAMES-generationFrame)/60);
    carCtx.fillStyle=secondsLeft<=10?"#ff8a65":"#aaa";
    carCtx.fillText(Math.max(0,secondsLeft)+"s",72,22);
    if(trainingPaused){
        carCtx.fillStyle="#ffd54f";
        carCtx.fillText("PAUSED (P)",110,22);
    }

    carCtx.font="12px monospace";
    carCtx.fillStyle="#fff";
    carCtx.fillText("Alive: "+alive+" / "+getPopulationSize(),12,40);
    carCtx.fillText("Dist:  "+dist+"px",12,58);
    carCtx.fillStyle="#aaa";
    const slider=getMutationRate();
    const boosted=isAutoEvolve() && effectiveMutationRate!==null && effectiveMutationRate>slider;
    carCtx.fillText("Mut:   "+slider.toFixed(2),12,74);
    if(boosted){
        carCtx.fillStyle="#ffd54f";
        carCtx.fillText("→"+effectiveMutationRate.toFixed(2),96,74);
    }
    if(isAutoEvolve()){
        carCtx.fillStyle="#00e676";
        carCtx.fillText("AUTO",150,74);
    }
    const speed=getSimSpeed();
    if(speed>1){
        carCtx.fillStyle="#ffd54f";
        carCtx.fillText(speed+"×",150,58);
    }

    if(generationEnded){
        carCtx.fillStyle="rgba(0,230,118,0.15)";
        carCtx.fillRect(5,5,190,boxHeight);
        carCtx.fillStyle="#00e676";
        carCtx.font="bold 11px monospace";
        const ending=generationEndLabel(GenerationStats.countOutcomes(cars));
        carCtx.fillText(ending+" — save & restart",12,93);
    }
    carCtx.restore();
}
