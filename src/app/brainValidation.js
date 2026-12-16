// Checks that a brain loaded from storage or a file fits the network.

function isFiniteNumberArray(arr,length){
    return Array.isArray(arr) && arr.length===length &&
        arr.every(v=>typeof v==="number" && Number.isFinite(v));
}

// Same layer sizes as `reference`, every weight and bias a finite number.
// A brain of another shape would feed undefined into Level.feedForward and
// silently produce cars that never steer, so reject it up front.
function isCompatibleBrain(brain,reference){
    if(!brain || !Array.isArray(brain.levels)) return false;
    if(brain.levels.length!==reference.levels.length) return false;
    return brain.levels.every((level,i)=>{
        const ins=reference.levels[i].inputs.length;
        const outs=reference.levels[i].outputs.length;
        return level &&
            Array.isArray(level.inputs) && level.inputs.length===ins &&
            Array.isArray(level.outputs) && level.outputs.length===outs &&
            isFiniteNumberArray(level.biases,outs) &&
            Array.isArray(level.weights) && level.weights.length===ins &&
            level.weights.every(row=>isFiniteNumberArray(row,outs));
    });
}

// Copy only the four fields a Level uses. inputs/outputs are scratch space that
// feedForward overwrites every tick, so they are rebuilt rather than trusted.
function cleanBrain(brain){
    return {levels:brain.levels.map(level=>({
        inputs:new Array(level.inputs.length).fill(0),
        outputs:new Array(level.outputs.length).fill(0),
        biases:level.biases.slice(),
        weights:level.weights.map(row=>row.slice()),
    }))};
}
