// Reads the training settings (sliders, selects, checkboxes) from the page.

function getMutationRate(){
    const el=document.getElementById("mutationRate");
    return el ? parseFloat(el.value) : 0.1;
}

function getPopulationSize(){
    const el=document.getElementById("populationSize");
    return el ? parseInt(el.value) : 100;
}

const SIM_SPEEDS=[1,2,4,8,16];

// Simulation steps run per animation frame.
function getSimSpeed(){
    const el=document.getElementById("simSpeed");
    const value=el ? parseInt(el.value,10) : 1;
    return SIM_SPEEDS.includes(value) ? value : 1;
}

function getReplayPackSize(){
    const el=document.getElementById("replayPackSize");
    return el ? parseInt(el.value) : 10;
}

function isAdaptiveMutation(){
    const el=document.getElementById("adaptiveMutation");
    return !!(el && el.checked);
}

function isAutoEvolve(){
    const el=document.getElementById("autoEvolve");
    return !!(el && el.checked);
}

// Moves the speed selector one step up (+1) or down (-1).
function changeSimSpeed(direction){
    const el=document.getElementById("simSpeed");
    if(!el) return;
    const index=SIM_SPEEDS.indexOf(getSimSpeed());
    const next=Math.max(0,Math.min(SIM_SPEEDS.length-1,index+direction));
    el.value=String(SIM_SPEEDS[next]);
}
