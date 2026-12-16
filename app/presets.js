// Built-in and custom evolution presets, including checkpoints.

const EVOLUTION_PRESETS={
    explore:{population:150,mutation:0.4},
    balanced:{population:80,mutation:0.15},
    exploit:{population:40,mutation:0.05},
};

function applyPreset(name){
    const preset=EVOLUTION_PRESETS[name];
    if(!preset) return;
    applyPresetValues(preset);
}

function applyPresetValues(preset){
    const popEl=document.getElementById("populationSize");
    const mutEl=document.getElementById("mutationRate");
    popEl.value=preset.population;
    mutEl.value=preset.mutation;
    document.getElementById("popValue").textContent=preset.population;
    document.getElementById("mutationValue").textContent=preset.mutation.toFixed(2);

    restartSim();
}

function getCustomPresets(){
    const presets=readStoredJSON("customPresets",{});
    return presets && typeof presets==="object" && !Array.isArray(presets) ? presets : {};
}

function setCustomPresets(presets){
    localStorage.setItem("customPresets",JSON.stringify(presets));
}

function saveCustomPreset(){
    const name=prompt("Name this preset:");
    if(!name) return;
    const trimmed=name.trim();
    if(!trimmed) return;

    const presets=getCustomPresets();
    presets[trimmed]={population:getPopulationSize(),mutation:getMutationRate()};
    setCustomPresets(presets);
    renderCustomPresets();
}

// A checkpoint is a custom preset that also carries the leader's brain, so
// applying it restarts from that exact network instead of whatever happens
// to be in bestBrain right now. Stored in the same map as plain presets so
// rename/delete need no changes; `brain` is simply an optional field.
function saveCheckpointPreset(){
    const name=prompt("Name this checkpoint (sliders + current leader's brain):");
    if(!name) return;
    const trimmed=name.trim();
    if(!trimmed) return;

    const presets=getCustomPresets();
    if(presets[trimmed] && !confirm('"'+trimmed+'" already exists. Overwrite it?')) return;
    presets[trimmed]={
        population:getPopulationSize(),
        mutation:getMutationRate(),
        brain:NeuralNetwork.clone(bestCar.brain),
        generation:genStats.generation+(generationEnded?0:1),
        distance:Math.max(0,Math.round(START_Y-bestCar.y)),
    };
    setCustomPresets(presets);
    renderCustomPresets();
}

function applyCustomPreset(name){
    const preset=getCustomPresets()[name];
    if(!preset) return;
    if(preset.brain){
        if(!isCompatibleBrain(preset.brain,cars[0].brain)){
            alert('Checkpoint "'+name+'" has a brain that doesn\'t fit this network. Sliders not changed.');
            return;
        }
        // restartSim() -> applyBrain() reads bestBrain, so write it first.
        localStorage.setItem("bestBrain",JSON.stringify(preset.brain));
    }
    applyPresetValues(preset);
}

function deleteCustomPreset(name){
    const presets=getCustomPresets();
    delete presets[name];
    setCustomPresets(presets);
    renderCustomPresets();
}

function renameCustomPreset(oldName){
    const presets=getCustomPresets();
    const preset=presets[oldName];
    if(!preset) return;

    const newName=prompt("Rename preset:",oldName);
    if(!newName) return;
    const trimmed=newName.trim();
    if(!trimmed || trimmed===oldName) return;
    if(presets[trimmed] && !confirm('"'+trimmed+'" already exists. Overwrite it?')) return;

    presets[trimmed]=preset;
    delete presets[oldName];
    setCustomPresets(presets);
    renderCustomPresets();
}
