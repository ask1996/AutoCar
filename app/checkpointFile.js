// Checkpoint files: one preset per file, exported and validated on import.

// --- Checkpoint files -------------------------------------------------------
// One preset per file, wrapped in an envelope so the importer can tell it apart
// from the two other JSON files this app writes (a bare brain, a replay array)
// and say which button the user actually wanted.
const CHECKPOINT_FILE_TYPE="self-driving-car/checkpoint";
const CHECKPOINT_FILE_VERSION=1;
const MAX_PRESET_NAME_LENGTH=60;

function buildCheckpointFile(name,preset){
    const file={
        type:CHECKPOINT_FILE_TYPE,
        version:CHECKPOINT_FILE_VERSION,
        name:name,
        population:preset.population,
        mutation:preset.mutation,
    };
    if(preset.brain){
        file.generation=preset.generation;
        file.distance=preset.distance;
        file.brain=preset.brain;
    }
    return file;
}

function checkpointFileName(name){
    const slug=name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
    return "checkpoint-"+(slug || "preset")+".json";
}

function downloadCustomPreset(name){
    const preset=getCustomPresets()[name];
    if(!preset) return;
    const data=JSON.stringify(buildCheckpointFile(name,preset),null,2);
    const blob=new Blob([data],{type:"application/json"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.href=url;
    a.download=checkpointFileName(name);
    a.click();
    URL.revokeObjectURL(url);
}

function sliderRange(id,fallbackMin,fallbackMax){
    const el=document.getElementById(id);
    const min=el ? parseFloat(el.min) : NaN;
    const max=el ? parseFloat(el.max) : NaN;
    return {
        min:Number.isFinite(min)?min:fallbackMin,
        max:Number.isFinite(max)?max:fallbackMax,
    };
}

// Returns {name,preset} built field by field from `data`, or throws an Error
// whose message is shown to the user. Nothing from the file is stored as-is:
// a preset that reaches localStorage is later read by applyPresetValues() and
// renderCustomPresets() without further checks, so this is the only gate.
function parseCheckpointFile(data,fallbackName,reference){
    if(Array.isArray(data)){
        throw new Error("this looks like a replay file. Use Import Replay instead");
    }
    if(!data || typeof data!=="object"){
        throw new Error("expected a JSON object");
    }
    if(data.type===BUNDLE_FILE_TYPE){
        throw new Error("this is a preset bundle, not a single checkpoint");
    }
    if(data.type!==CHECKPOINT_FILE_TYPE){
        if(Array.isArray(data.levels)){
            throw new Error("this looks like a bare brain file. Use Import instead");
        }
        throw new Error("not a checkpoint file");
    }
    if(data.version!==CHECKPOINT_FILE_VERSION){
        throw new Error("unsupported checkpoint version "+data.version);
    }

    const pop=sliderRange("populationSize",20,200);
    if(!Number.isInteger(data.population) || data.population<pop.min || data.population>pop.max){
        throw new Error("population must be a whole number from "+pop.min+" to "+pop.max);
    }
    const mut=sliderRange("mutationRate",0,1);
    if(typeof data.mutation!=="number" || !Number.isFinite(data.mutation) ||
        data.mutation<mut.min || data.mutation>mut.max){
        throw new Error("mutation must be a number from "+mut.min+" to "+mut.max);
    }

    const preset={population:data.population,mutation:data.mutation};
    if(data.brain!==undefined){
        if(!isCompatibleBrain(data.brain,reference)){
            throw new Error("the brain doesn't fit this network ("+
                reference.levels.map(l=>l.inputs.length).concat(
                    reference.levels[reference.levels.length-1].outputs.length).join("-")+
                " expected)");
        }
        preset.brain=cleanBrain(data.brain);
        // Display-only metadata: a bad value shouldn't sink a good brain.
        preset.generation=Number.isInteger(data.generation) && data.generation>=0 ? data.generation : 0;
        preset.distance=Number.isFinite(data.distance) && data.distance>=0 ? Math.round(data.distance) : 0;
    }

    let name=typeof data.name==="string" ? data.name.trim() : "";
    if(!name) name=String(fallbackName || "").trim() || "Imported";
    return {name:name.slice(0,MAX_PRESET_NAME_LENGTH).trim() || "Imported",preset};
}

// "Fast" -> "Fast (2)" -> "Fast (3)". Importing never overwrites: the file may
// come from another machine where the same name meant a different brain.
function uniquePresetName(name,presets){
    if(!Object.prototype.hasOwnProperty.call(presets,name)) return name;
    for(let i=2;;i++){
        const candidate=name+" ("+i+")";
        if(!Object.prototype.hasOwnProperty.call(presets,candidate)) return candidate;
    }
}

// Adds the checkpoint to the list without applying it, so importing a file
// never touches the saved brain or restarts a run in progress.
function importCheckpointText(text,fallbackName){
    const {name,preset}=parseCheckpointFile(JSON.parse(text),fallbackName,cars[0].brain);
    const presets=getCustomPresets();
    const finalName=uniquePresetName(name,presets);
    presets[finalName]=preset;
    setCustomPresets(presets);
    renderCustomPresets();
    return finalName;
}
