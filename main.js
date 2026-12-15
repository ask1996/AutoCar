// y position every AI car starts from. Distance driven is START_Y - y,
// because the cars travel towards negative y.
const START_Y=100;

// Size of every car, AI and traffic. Replays store only position and angle
// and rebuild the outline from these.
const CAR_WIDTH=30;
const CAR_HEIGHT=50;

// AI cars that make no forward progress for this many frames (about five
// seconds at 60 fps) are retired so the generation can end.
const STALL_FRAMES=300;

// Share of each generation copied unchanged into the next one by
// auto-evolve (at least one car).
const ELITE_FRACTION=0.05;

// Distance over which a ramped endless course goes from easy to hard.
const COURSE_RAMP_DISTANCE=8000;

// All-time best brains kept by auto-evolve, and how many of each
// generation's best are offered to it.
const HALL_OF_FAME_SIZE=5;
const HALL_OF_FAME_CANDIDATES=3;

// A generation ends after this many frames (one minute at 60 fps) even if
// cars are still driving. Without it a car that gets past all the traffic,
// or survives an endless course, would keep the generation going forever.
const MAX_GENERATION_FRAMES=3600;

const carCanvas=document.getElementById("carCanvas");
carCanvas.width=200;
const networkCanvas=document.getElementById("networkCanvas");
networkCanvas.width=300;

const carCtx=carCanvas.getContext("2d");
const networkCtx=networkCanvas.getContext("2d");
const road=new Road(carCanvas.width/2,carCanvas.width*0.9);
// Resizing a canvas reallocates its bitmap and resets every context
// setting, so only do it when the window size actually changes; each frame
// just clears the pixels.
function resizeCanvases(){
    carCanvas.height=window.innerHeight;
    networkCanvas.height=window.innerHeight;
}

function clearCanvases(){
    carCtx.setTransform(1,0,0,1,0,0);
    carCtx.clearRect(0,0,carCanvas.width,carCanvas.height);
    networkCtx.setTransform(1,0,0,1,0,0);
    networkCtx.clearRect(0,0,networkCanvas.width,networkCanvas.height);
}

resizeCanvases();
window.addEventListener("resize",resizeCanvases);
window.addEventListener("load",updateBestDistanceLabel);

let cars=generateCars(getPopulationSize());
let bestCar=cars[0];
applyBrain(cars);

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

function onPopulationChange(){
    restartSim();
}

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

// --- Preset bundles -----------------------------------------------------------
// Every custom preset in one file, so moving to another browser is one export
// and one import instead of one per row. Its own type (not checkpoint v2) so an
// older copy of the app rejects it by name instead of misreading it, and so the
// single-checkpoint format stays exactly what it was. Each entry is a complete
// v1 checkpoint object, which lets parseCheckpointFile() validate it unchanged.
const BUNDLE_FILE_TYPE="self-driving-car/preset-bundle";
const BUNDLE_FILE_VERSION=1;

function buildPresetBundle(presets){
    return {
        type:BUNDLE_FILE_TYPE,
        version:BUNDLE_FILE_VERSION,
        presets:Object.keys(presets).map(name=>buildCheckpointFile(name,presets[name])),
    };
}

function presetBundleFileName(date){
    return "presets-"+(date || new Date()).toISOString().slice(0,10)+".json";
}

function downloadAllPresets(){
    const presets=getCustomPresets();
    if(Object.keys(presets).length===0) return;
    const data=JSON.stringify(buildPresetBundle(presets),null,2);
    const blob=new Blob([data],{type:"application/json"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.href=url;
    a.download=presetBundleFileName();
    a.click();
    URL.revokeObjectURL(url);
}

// Validates every entry on its own: one broken preset (hand-edited, or a brain
// from a different network) is reported and skipped, the rest still import.
// Valid entries are written in a single setCustomPresets() call, so storage
// never holds half a bundle. Never overwrites; never applies.
// Returns {added:[finalName...], errors:["#i name: reason"...]}; throws only
// when the file itself isn't a usable bundle.
function importPresetBundleData(data){
    if(!data || typeof data!=="object" || data.type!==BUNDLE_FILE_TYPE){
        throw new Error("not a preset bundle file");
    }
    if(data.version!==BUNDLE_FILE_VERSION){
        throw new Error("unsupported preset bundle version "+data.version);
    }
    if(!Array.isArray(data.presets) || data.presets.length===0){
        throw new Error("the bundle has no presets");
    }

    const reference=cars[0].brain;
    const presets=getCustomPresets();
    const result={added:[],errors:[]};
    data.presets.forEach((entry,i)=>{
        const label="#"+(i+1)+(entry && typeof entry.name==="string" && entry.name.trim() ?
            " \u201c"+entry.name.trim().slice(0,MAX_PRESET_NAME_LENGTH)+"\u201d" : "");
        try{
            const {name,preset}=parseCheckpointFile(entry,"Imported",reference);
            const finalName=uniquePresetName(name,presets);
            presets[finalName]=preset;
            result.added.push(finalName);
        }catch(err){
            result.errors.push(label+": "+err.message);
        }
    });
    if(result.added.length>0){
        setCustomPresets(presets);
        renderCustomPresets();
    }
    return result;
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

function loadCheckpointFromFile(event){
    const file=event.target.files[0];
    if(!file) return;
    const reader=new FileReader();
    reader.onload=function(e){
        try{
            const data=JSON.parse(e.target.result);
            if(classifyImportData(data)==="bundle"){
                const result=importPresetBundleData(data);
                if(result.added.length>0) showToast(describeBundleAdded(result.added),false);
                if(result.errors.length>0){
                    alert("Some presets in "+file.name+" were not imported:\n"+result.errors.join("\n"));
                }
                return;
            }
            importCheckpointText(e.target.result,file.name.replace(/\.json$/i,""));
        }catch(err){
            alert("Invalid checkpoint file: "+err.message);
        }
    };
    reader.readAsText(file);
    event.target.value="";
}

function renderCustomPresets(){
    const list=document.getElementById("customPresetList");
    if(!list) return;
    const presets=getCustomPresets();
    list.innerHTML="";
    const exportAll=document.getElementById("exportAllPresetsBtn");
    if(exportAll) exportAll.disabled=Object.keys(presets).length===0;

    for(const name in presets){
        const preset=presets[name];
        const row=document.createElement("div");
        row.className="customPresetRow";

        const applyBtn=document.createElement("button");
        applyBtn.textContent=name;
        applyBtn.title="N="+preset.population+", mutation="+preset.mutation.toFixed(2);
        if(preset.brain){
            applyBtn.textContent="◆ "+name;
            applyBtn.classList.add("checkpointPresetBtn");
            applyBtn.title+="\nBrain from gen "+preset.generation+" ("+preset.distance+"px)"+
                "\nApplying replaces your saved brain";
        }
        applyBtn.onclick=()=>applyCustomPreset(name);

        const renameBtn=document.createElement("button");
        renameBtn.textContent="✎";
        renameBtn.className="renamePresetBtn";
        renameBtn.title="Rename preset";
        renameBtn.onclick=(e)=>{
            e.stopPropagation();
            renameCustomPreset(name);
        };

        const exportBtn=document.createElement("button");
        exportBtn.textContent="⤓";
        exportBtn.className="exportPresetBtn";
        exportBtn.title=preset.brain?"Download this checkpoint as a file":"Download this preset as a file";
        exportBtn.onclick=(e)=>{
            e.stopPropagation();
            downloadCustomPreset(name);
        };

        const deleteBtn=document.createElement("button");
        deleteBtn.textContent="×";
        deleteBtn.className="deletePresetBtn";
        deleteBtn.title="Delete preset";
        deleteBtn.onclick=(e)=>{
            e.stopPropagation();
            deleteCustomPreset(name);
        };

        row.appendChild(applyBtn);
        row.appendChild(renameBtn);
        row.appendChild(exportBtn);
        row.appendChild(deleteBtn);
        list.appendChild(row);
    }
}

renderCustomPresets();

// Parses JSON from localStorage, returning `fallback` when the key is missing
// or the stored text is not valid JSON (hand-edited, truncated by a full
// quota, written by an older version), so one bad entry cannot stop the page
// from loading.
function readStoredJSON(key,fallback){
    const raw=localStorage.getItem(key);
    if(raw===null) return fallback;
    try{
        return JSON.parse(raw);
    }catch(err){
        console.warn('Ignoring unreadable localStorage "'+key+'":',err);
        return fallback;
    }
}

function applyBrain(carList){
    const saved=readStoredJSON("bestBrain",null);
    if(!saved || !carList.length) return;
    if(!isCompatibleBrain(saved,carList[0].brain)){
        console.warn("Saved brain does not match the network shape; starting fresh.");
        return;
    }
    const rate=getMutationRate();
    for(let i=0;i<carList.length;i++){
        carList[i].brain=NeuralNetwork.clone(saved);
        if(i!=0){
            NeuralNetwork.mutate(carList[i].brain,rate);
        }
    }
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
}

// [lane, y] of each traffic car. They all drive straight ahead at speed 2.
const TRAFFIC_LAYOUT=[
    [1,-100],
    [0,-300],[2,-300],
    [0,-500],[1,-500],
    [2,-700],[0,-700],
    [1,-900],[2,-900],
    [2,-1100],[1,-1100],
    [2,-1300],[0,-1300],
];
function buildClassicTraffic(){
    return TRAFFIC_LAYOUT.map(
        ([lane,y])=>new Car(road.getLaneCenter(lane),y,CAR_WIDTH,CAR_HEIGHT,"Dummy",2)
    );
}
function getCourse(){
    const el=document.getElementById("course");
    return el && el.value==="endless" ? "endless" : "classic";
}

function isCourseRotated(){
    const el=document.getElementById("courseRotate");
    return !!(el && el.checked);
}

function isCourseRamped(){
    const el=document.getElementById("courseRamp");
    return !!(el && el.checked);
}

function getCourseSeed(){
    const el=document.getElementById("courseSeed");
    const seed=el ? el.value.trim() : "";
    return seed || "1";
}

// Generator for the endless course, or null on the classic course.
let trafficGenerator=null;

// Fresh traffic for a new generation. Every generation on the endless
// course gets the same road for the same seed, so generations are compared
// fairly; change the seed for a new road.
function buildTraffic(){
    if(getCourse()==="endless"){
        trafficGenerator=new TrafficGenerator({
            road,
            rng:createRng(TrafficGenerator.seedFor(
                getCourseSeed(),genStats.generation+1,isCourseRotated()
            )),
            firstRowY:START_Y-200,
            carWidth:CAR_WIDTH,
            carHeight:CAR_HEIGHT,
            rampDistance:isCourseRamped()?COURSE_RAMP_DISTANCE:0,
        });
        return trafficGenerator.update(START_Y);
    }
    trafficGenerator=null;
    return buildClassicTraffic();
}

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

function loadHallOfFame(){
    const reference=cars[0].brain;
    return HallOfFame.fromJSON(
        readStoredJSON("hallOfFame",[]),
        HALL_OF_FAME_SIZE,
        brain=>isCompatibleBrain(brain,reference)
    );
}

let hallOfFame=loadHallOfFame();

function polygonAt(x,y,angle,width,height){
    const points=[];
    const rad=Math.hypot(width,height)/2;
    const alpha=Math.atan2(width,height);
    points.push({x:x-Math.sin(angle-alpha)*rad,y:y-Math.cos(angle-alpha)*rad});
    points.push({x:x-Math.sin(angle+alpha)*rad,y:y-Math.cos(angle+alpha)*rad});
    points.push({x:x-Math.sin(Math.PI+angle-alpha)*rad,y:y-Math.cos(Math.PI+angle-alpha)*rad});
    points.push({x:x-Math.sin(Math.PI+angle+alpha)*rad,y:y-Math.cos(Math.PI+angle+alpha)*rad});
    return points;
}

// Top `size` cars by distance at this tick, excluding the leader (already stored
// as the frame's own x/y/angle). Tuples instead of keyed objects roughly halve
// the exported file size, which matters since the pack is recorded every tick.
function capturePack(carList,leader,size){
    if(size<=0) return [];
    return carList
        .filter(c=>c!==leader)
        .sort((a,b)=>a.y-b.y)
        .slice(0,size)
        .map(c=>[
            Math.round(c.x*10)/10,
            Math.round(c.y*10)/10,
            Math.round(c.angle*1000)/1000,
            c.damaged?1:0
        ]);
}

// Traffic cars are recorded only this far ahead of or behind the leader:
// enough to fill the view, without storing the whole endless course.
const REPLAY_TRAFFIC_RANGE=1000;

// Positions of the traffic near the leader, as [x, y] pairs rounded like
// the pack. Traffic only drives straight ahead, so no angle is needed.
function captureTraffic(trafficList,leader){
    const out=[];
    for(const car of trafficList){
        if(Math.abs(car.y-leader.y)<=REPLAY_TRAFFIC_RANGE){
            out.push([Math.round(car.x*10)/10,Math.round(car.y*10)/10]);
        }
    }
    return out;
}

function drawPolygon(ctx,poly){
    ctx.beginPath();
    ctx.moveTo(poly[0].x,poly[0].y);
    for(let i=1;i<poly.length;i++){
        ctx.lineTo(poly[i].x,poly[i].y);
    }
    ctx.fill();
}

function startReplay(){
    if(!lastRunFrames || lastRunFrames.length===0) return;
    replaying=true;
    replayPaused=false;
    replayIndex=0;
    selectedGhost=null;

    const replayBtn=document.getElementById("replayBtn");
    if(replayBtn) replayBtn.disabled=true;

    const pauseBtn=document.getElementById("replayPauseBtn");
    if(pauseBtn){
        pauseBtn.disabled=false;
        pauseBtn.textContent="Pause";
    }

    const scrub=document.getElementById("replayScrub");
    if(scrub){
        scrub.max=lastRunFrames.length-1;
        scrub.value=0;
        scrub.disabled=false;
    }
}

function toggleReplayPause(){
    if(!replaying) return;
    replayPaused=!replayPaused;
    const pauseBtn=document.getElementById("replayPauseBtn");
    if(pauseBtn) pauseBtn.textContent=replayPaused?"Play":"Pause";
}

function scrubReplay(value){
    if(!lastRunFrames || lastRunFrames.length===0) return;
    replaying=true;
    replayPaused=true;
    replayIndex=Math.min(parseInt(value),lastRunFrames.length-1);

    const replayBtn=document.getElementById("replayBtn");
    if(replayBtn) replayBtn.disabled=true;

    const pauseBtn=document.getElementById("replayPauseBtn");
    if(pauseBtn){
        pauseBtn.disabled=false;
        pauseBtn.textContent="Play";
    }
}

function updateScrubBar(){
    const scrub=document.getElementById("replayScrub");
    if(scrub) scrub.value=replayIndex;
}

function renderReplayFrame(frame){
    clearCanvases();

    carCtx.save();
    carCtx.translate(0,-frame.y+carCanvas.height*0.7);
    road.draw(carCtx);
    if(Array.isArray(frame.traffic)){
        // Traffic where it was when this frame was recorded.
        carCtx.fillStyle="red";
        for(const [x,y] of frame.traffic){
            drawPolygon(carCtx,polygonAt(x,y,0,CAR_WIDTH,CAR_HEIGHT));
        }
    }else{
        // Replays from before traffic was recorded: best effort.
        for(let i=0;i<traffic.length;i++){
            traffic[i].draw(carCtx,"red");
        }
    }

    const pack=frame.pack || [];
    let packCrashed=0;
    carCtx.globalAlpha=0.35;
    for(const [x,y,angle,damaged] of pack){
        if(damaged) packCrashed++;
        carCtx.fillStyle=damaged?"gray":"blue";
        drawPolygon(carCtx,polygonAt(x,y,angle,CAR_WIDTH,CAR_HEIGHT));
    }
    carCtx.globalAlpha=1;

    carCtx.fillStyle="#ffd600";
    drawPolygon(carCtx,polygonAt(frame.x,frame.y,frame.angle,CAR_WIDTH,CAR_HEIGHT));

    const info=ghostInfo(frame,selectedGhost);
    if(info){
        carCtx.strokeStyle="#ff4081";
        carCtx.lineWidth=3;
        const poly=polygonAt(info.x,info.y,info.angle,CAR_WIDTH,CAR_HEIGHT);
        carCtx.beginPath();
        carCtx.moveTo(poly[0].x,poly[0].y);
        for(let i=1;i<poly.length;i++) carCtx.lineTo(poly[i].x,poly[i].y);
        carCtx.closePath();
        carCtx.stroke();
    }
    carCtx.restore();

    const hudHeight=(pack.length?58:40)+(info?36:0);
    carCtx.save();
    carCtx.fillStyle="rgba(0,0,0,0.55)";
    carCtx.fillRect(5,5,190,hudHeight);
    carCtx.font="bold 12px monospace";
    carCtx.fillStyle="#ffd600";
    carCtx.fillText(replayPaused?"Replay (paused)":"Replay",12,22);
    carCtx.font="12px monospace";
    carCtx.fillStyle="#fff";
    carCtx.fillText("Frame "+(replayIndex+1)+" / "+lastRunFrames.length,12,40);
    if(pack.length){
        carCtx.fillStyle="#aaa";
        carCtx.fillText("Pack:  "+pack.length+" ("+packCrashed+" crashed)",12,56);
    }
    if(info){
        const top=pack.length?74:56;
        carCtx.fillStyle="#ff4081";
        carCtx.fillText("#"+info.rank+(info.rank===1?" leader":"")+(info.damaged?" (crashed)":""),12,top);
        carCtx.fillStyle="#fff";
        carCtx.fillText("Dist "+info.dist+"px"+(info.rank===1?"":"  gap -"+info.gap),12,top+16);
    }
    carCtx.restore();
}

// Rank/distance readout for the selected car at this frame, or null if the
// selection doesn't exist here (e.g. a shorter pack in an imported replay).
function ghostInfo(frame,selection){
    if(selection===null || !frame) return null;
    let x,y,angle,damaged;
    if(selection===-1){
        ({x,y,angle}=frame);
        damaged=0;
    }else{
        const entry=(frame.pack || [])[selection];
        if(!entry) return null;
        [x,y,angle,damaged]=entry;
    }
    return {
        rank:selection+2,
        x,y,angle,
        damaged:!!damaged,
        dist:Math.max(0,Math.round(START_Y-y)),
        gap:Math.round(y-frame.y)
    };
}

function pointInPolygon(pt,poly){
    let inside=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
        const a=poly[i],b=poly[j];
        if((a.y>pt.y)!==(b.y>pt.y) &&
            pt.x<(b.x-a.x)*(pt.y-a.y)/(b.y-a.y)+a.x){
            inside=!inside;
        }
    }
    return inside;
}

// Mirrors the translate() in renderReplayFrame, plus CSS-size scaling in case
// the canvas is displayed at a different size than its backing store.
function replayClickToWorld(clientX,clientY,frame){
    const rect=carCanvas.getBoundingClientRect();
    const cx=(clientX-rect.left)*(carCanvas.width/(rect.width || carCanvas.width));
    const cy=(clientY-rect.top)*(carCanvas.height/(rect.height || carCanvas.height));
    return {x:cx,y:cy+frame.y-carCanvas.height*0.7};
}

// Hit-test in reverse draw order so the car painted on top wins: the leader
// first, then the pack from last-drawn to first-drawn.
function hitTestReplayFrame(frame,pt){
    if(pointInPolygon(pt,polygonAt(frame.x,frame.y,frame.angle,CAR_WIDTH,CAR_HEIGHT))) return -1;
    const pack=frame.pack || [];
    for(let i=pack.length-1;i>=0;i--){
        const [x,y,angle]=pack[i];
        if(pointInPolygon(pt,polygonAt(x,y,angle,CAR_WIDTH,CAR_HEIGHT))) return i;
    }
    return null;
}

function onReplayCanvasClick(event){
    if(!replaying || !replayPaused || !lastRunFrames) return;
    const frame=lastRunFrames[replayIndex];
    const hit=hitTestReplayFrame(frame,replayClickToWorld(event.clientX,event.clientY,frame));
    selectedGhost=(hit===selectedGhost)?null:hit;
    renderReplayFrame(frame);
}

function onReplayCanvasHover(event){
    if(!replaying || !replayPaused || !lastRunFrames){
        carCanvas.style.cursor="";
        return;
    }
    const frame=lastRunFrames[replayIndex];
    const hit=hitTestReplayFrame(frame,replayClickToWorld(event.clientX,event.clientY,frame));
    carCanvas.style.cursor=hit===null?"":"pointer";
}

carCanvas.addEventListener("click",onReplayCanvasClick);
carCanvas.addEventListener("mousemove",onReplayCanvasHover);

function drawReplayFrame(){
    renderReplayFrame(lastRunFrames[replayIndex]);
    updateScrubBar();

    if(replayPaused) return;

    replayIndex++;
    if(replayIndex>=lastRunFrames.length){
        replaying=false;
        replayPaused=false;
        const replayBtn=document.getElementById("replayBtn");
        if(replayBtn) replayBtn.disabled=false;
        const pauseBtn=document.getElementById("replayPauseBtn");
        if(pauseBtn) pauseBtn.disabled=true;
    }
}

function stepReplay(delta){
    if(!replaying || !replayPaused || !lastRunFrames) return;
    replayIndex=Math.min(Math.max(replayIndex+delta,0),lastRunFrames.length-1);
    renderReplayFrame(lastRunFrames[replayIndex]);
    updateScrubBar();
}

// S = Save, R = Restart, P = pause training, Space = pause the replay.
// Ignored while typing in a field or with a
// modifier held, so Ctrl+S / Ctrl+R keep their browser meaning.
document.addEventListener("keydown",(event)=>{
    if(event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    const tag=event.target && event.target.tagName;
    if(tag==="INPUT" || tag==="TEXTAREA" || tag==="SELECT") return;
    const key=event.key.toLowerCase();
    if(key==="s"){
        event.preventDefault();
        save();
    }else if(key==="r"){
        event.preventDefault();
        restartSim();
    }else if(key==="+" || key==="=" || key==="-"){
        event.preventDefault();
        changeSimSpeed(key==="-" ? -1 : 1);
    }else if(key==="p"){
        event.preventDefault();
        toggleTrainingPause();
    }else if(key===" " && replaying){
        event.preventDefault();
        toggleReplayPause();
    }
});

document.addEventListener("keydown",(event)=>{
    if(!replaying || !replayPaused) return;
    if(event.key==="ArrowLeft"){
        event.preventDefault();
        stepReplay(-1);
    }else if(event.key==="ArrowRight"){
        event.preventDefault();
        stepReplay(1);
    }
});

animate();

function isAdaptiveMutation(){
    const el=document.getElementById("adaptiveMutation");
    return !!(el && el.checked);
}

function nextMutationRate(){
    const base=getMutationRate();
    if(!isAdaptiveMutation()) return base;
    return Genetics.adaptiveMutationRate(base,Genetics.stagnation(genStats.history));
}

function isAutoEvolve(){
    const el=document.getElementById("autoEvolve");
    return !!(el && el.checked);
}

function getSavedBestDistance(){
    const value=Number(localStorage.getItem("bestDistance"));
    return Number.isFinite(value) && value>0 ? value : 0;
}

function updateBestDistanceLabel(){
    const el=document.getElementById("bestDistance");
    if(!el) return;
    const best=getSavedBestDistance();
    el.textContent="Best: "+(best>0 ? Math.round(best)+"px" : "–")+
        (hallOfFame.length ? "  HoF "+hallOfFame.length : "");
}

// Saves `brain` as the best brain if it went further than the saved one.
// Returns true when it was saved.
function keepIfBest(brain,distance){
    if(distance<=getSavedBestDistance()) return false;
    localStorage.setItem("bestBrain",JSON.stringify(brain));
    localStorage.setItem("bestDistance",String(Math.round(distance)));
    updateBestDistanceLabel();
    return true;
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

function save(){
    localStorage.setItem("bestBrain",
        JSON.stringify(bestCar.brain));
    const dist=Math.max(0,Math.round(START_Y-bestCar.y));
    localStorage.setItem("bestDistance",String(dist));
    updateBestDistanceLabel();
    showToast("Saved the leader's brain ("+dist+"px). Restart to train from it.");
}

function discard(){
    if(!localStorage.getItem("bestBrain")){
        showToast("There is no saved brain to delete.");
        return;
    }
    if(!confirm("Delete the saved brain? Training will start over from random brains.")) return;
    localStorage.removeItem("bestBrain");
    localStorage.removeItem("bestDistance");
    localStorage.removeItem("hallOfFame");
    hallOfFame=new HallOfFame(HALL_OF_FAME_SIZE);
    updateBestDistanceLabel();
    showToast("Saved brain deleted. The next restart uses random brains.");
}

function downloadStats(){
    if(genStats.history.length===0){
        showToast("No generations recorded yet.");
        return;
    }
    const blob=new Blob([GenerationStats.toCSV(genStats.history)],{type:"text/csv"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.href=url;
    a.download="generations-"+genStats.generation+".csv";
    a.click();
    URL.revokeObjectURL(url);
}

function clearStats(){
    genStats.clearHistory();
    showToast("Generation history cleared.");
}

function downloadBrain(){
    const data=JSON.stringify(bestCar.brain,null,2);
    const blob=new Blob([data],{type:"application/json"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.href=url;
    a.download="best-brain-gen"+genStats.generation+".json";
    a.click();
    URL.revokeObjectURL(url);
}

// Validates a bare-brain file and writes it as the saved brain. The caller
// reloads the page so every car is rebuilt from it.
function importBrainText(text){
    const brain=JSON.parse(text);
    if(brain && brain.type===CHECKPOINT_FILE_TYPE){
        throw new Error("this is a checkpoint file. Use Import File under Presets instead");
    }
    if(brain && brain.type===BUNDLE_FILE_TYPE){
        throw new Error("this is a preset bundle. Use Import File under Presets instead");
    }
    if(!isCompatibleBrain(brain,cars[0].brain)){
        throw new Error("the brain doesn't fit this network. Saved brain not changed");
    }
    localStorage.setItem("bestBrain",JSON.stringify(cleanBrain(brain)));
}

function loadBrainFromFile(event){
    const file=event.target.files[0];
    if(!file) return;
    const reader=new FileReader();
    reader.onload=function(e){
        try{
            importBrainText(e.target.result);
            location.reload();
        }catch(err){
            alert("Invalid brain file: "+err.message);
        }
    };
    reader.readAsText(file);
    event.target.value="";
}

function downloadReplay(){
    if(!lastRunFrames || lastRunFrames.length===0) return;
    const data=JSON.stringify(lastRunFrames);
    const blob=new Blob([data],{type:"application/json"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.href=url;
    a.download="replay-gen"+genStats.generation+".json";
    a.click();
    URL.revokeObjectURL(url);
}

function isValidPackEntry(entry){
    return Array.isArray(entry) && entry.length===4 && entry.every(v=>typeof v==="number");
}

// `pack` is optional so replays exported before multi-car recording still load.
function isValidTrafficEntry(entry){
    return Array.isArray(entry) && entry.length===2 && entry.every(v=>typeof v==="number" && Number.isFinite(v));
}

function isValidReplayFrames(frames){
    return Array.isArray(frames) && frames.length>0 && frames.every(
        f=>f && typeof f.x==="number" && typeof f.y==="number" && typeof f.angle==="number" &&
            (f.pack===undefined || (Array.isArray(f.pack) && f.pack.every(isValidPackEntry))) &&
            (f.traffic===undefined || (Array.isArray(f.traffic) && f.traffic.every(isValidTrafficEntry)))
    );
}

// Validates a replay array and makes it the current replay, with the same
// enabled controls a just-finished generation would leave behind.
function importReplayText(text){
    const frames=JSON.parse(text);
    if(!isValidReplayFrames(frames)){
        throw new Error("expected a non-empty array of {x,y,angle,pack?} frames");
    }
    lastRunFrames=frames;
    selectedGhost=null;

    const replayBtn=document.getElementById("replayBtn");
    if(replayBtn) replayBtn.disabled=false;
    const scrub=document.getElementById("replayScrub");
    if(scrub){
        scrub.max=lastRunFrames.length-1;
        scrub.value=0;
        scrub.disabled=false;
    }
    return frames.length;
}

function loadReplayFromFile(event){
    const file=event.target.files[0];
    if(!file) return;
    const reader=new FileReader();
    reader.onload=function(e){
        try{
            importReplayText(e.target.result);
        }catch(err){
            alert("Invalid replay file: "+err.message);
        }
    };
    reader.readAsText(file);
    event.target.value="";
}

// --- Drag-and-drop import -----------------------------------------------------
// The app writes three kinds of JSON and each has its own Import button. A file
// dropped anywhere on the page is routed by what is inside it, not by its name
// (people rename downloads), using the same validators the buttons use.

// "checkpoint" | "bundle" | "brain" | "replay" | null, from the parsed JSON alone. This
// only decides where a file goes; the importer it is routed to still validates
// every field, so a file that is shaped right but broken still gets a precise
// error from the right place.
function classifyImportData(data){
    if(Array.isArray(data)) return "replay";
    if(!data || typeof data!=="object") return null;
    if(data.type===CHECKPOINT_FILE_TYPE) return "checkpoint";
    if(data.type===BUNDLE_FILE_TYPE) return "bundle";
    if(Array.isArray(data.levels)) return "brain";
    return null;
}

const IMPORT_KIND_LABEL={checkpoint:"checkpoint",bundle:"preset bundle",brain:"brain",replay:"replay"};

// Imports a batch of {name,text} files. Checkpoints and the replay are applied
// first because they don't need a reload; a brain is applied last, after a
// confirm(), because writing it reloads the page. Returns a summary
// {added:[], replay:null|frames, brain:"applied"|"declined"|null, errors:[]}
// so the caller (and the tests) can see exactly what happened.
function importDroppedTexts(files){
    const result={added:[],replay:null,brain:null,errors:[]};
    const brains=[];
    let replayFile=null;

    for(const file of files){
        const fallback=file.name.replace(/\.json$/i,"");
        let data;
        try{
            data=JSON.parse(file.text);
        }catch(err){
            result.errors.push(file.name+": not valid JSON");
            continue;
        }
        const kind=classifyImportData(data);
        if(kind==="checkpoint"){
            try{
                result.added.push(importCheckpointText(file.text,fallback));
            }catch(err){
                result.errors.push(file.name+": "+err.message);
            }
        }else if(kind==="bundle"){
            try{
                const bundle=importPresetBundleData(data);
                result.added.push(...bundle.added);
                for(const e of bundle.errors) result.errors.push(file.name+" "+e);
            }catch(err){
                result.errors.push(file.name+": "+err.message);
            }
        }else if(kind==="replay"){
            // One replay slot: if several are dropped, the last valid one wins
            // and the others are reported rather than silently discarded.
            if(replayFile) result.errors.push(replayFile.name+": skipped, only one replay can be loaded at a time");
            replayFile=file;
        }else if(kind==="brain"){
            brains.push(file);
        }else{
            result.errors.push(file.name+": not a brain, replay, checkpoint or preset bundle file from this app");
        }
    }

    if(replayFile){
        try{
            result.replay=importReplayText(replayFile.text);
        }catch(err){
            result.errors.push(replayFile.name+": "+err.message);
        }
    }

    if(brains.length>1){
        for(const b of brains) result.errors.push(b.name+": skipped, drop one brain file at a time");
    }else if(brains.length===1){
        const b=brains[0];
        const lost=result.replay!==null ? " The replay you just dropped is not kept across the reload." : "";
        if(confirm("Replace the saved brain with "+b.name+"? The page will reload."+lost)){
            try{
                importBrainText(b.text);
                result.brain="applied";
            }catch(err){
                result.errors.push(b.name+": "+err.message);
            }
        }else{
            result.brain="declined";
        }
    }
    return result;
}

function describeBundleAdded(added){
    if(added.length===1) return "Added preset \u201c"+added[0]+"\u201d";
    return added.length>1 ? "Added "+added.length+" presets" : "";
}

function describeImportResult(result){
    const parts=[];
    if(result.added.length>0) parts.push(describeBundleAdded(result.added));
    if(result.replay!==null) parts.push("Loaded replay ("+result.replay+" frames)");
    if(result.brain==="declined") parts.push("Brain not changed");
    return parts.join(" \u00b7 ");
}

let toastTimer=null;
function showToast(message,isError){
    const toast=document.getElementById("importToast");
    if(!toast || !message) return;
    toast.textContent=message;
    toast.classList.toggle("error",!!isError);
    toast.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>toast.classList.remove("visible"),3500);
}

function readFileText(file){
    return new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=e=>resolve({name:file.name,text:e.target.result});
        reader.onerror=()=>reject(new Error(file.name+": could not be read"));
        reader.readAsText(file);
    });
}

async function handleDroppedFiles(fileList){
    const files=Array.from(fileList || []);
    if(files.length===0) return null;
    const read=[];
    const readErrors=[];
    for(const f of files){
        try{ read.push(await readFileText(f)); }
        catch(err){ readErrors.push(err.message); }
    }
    const result=importDroppedTexts(read);
    result.errors=readErrors.concat(result.errors);
    if(result.brain==="applied"){
        location.reload();
        return result;
    }
    const summary=describeImportResult(result);
    if(summary) showToast(summary,false);
    if(result.errors.length>0){
        alert("Some files were not imported:\n"+result.errors.join("\n"));
    }
    return result;
}

// dragenter/dragleave fire for every child element crossed, so a counter
// rather than a boolean decides when the pointer has really left the window.
let dragDepth=0;
function isFileDrag(event){
    const types=event.dataTransfer && event.dataTransfer.types;
    return !!types && Array.from(types).includes("Files");
}
function setDropOverlay(visible){
    const overlay=document.getElementById("dropOverlay");
    if(overlay) overlay.classList.toggle("visible",visible);
}
window.addEventListener("dragenter",event=>{
    if(!isFileDrag(event)) return;
    event.preventDefault();
    dragDepth++;
    setDropOverlay(true);
});
window.addEventListener("dragover",event=>{
    if(!isFileDrag(event)) return;
    // Without this the browser navigates away to show the dropped file.
    event.preventDefault();
    event.dataTransfer.dropEffect="copy";
});
window.addEventListener("dragleave",event=>{
    if(!isFileDrag(event)) return;
    dragDepth=Math.max(0,dragDepth-1);
    if(dragDepth===0) setDropOverlay(false);
});
window.addEventListener("drop",event=>{
    if(!isFileDrag(event)) return;
    event.preventDefault();
    dragDepth=0;
    setDropOverlay(false);
    handleDroppedFiles(event.dataTransfer.files);
});

function generateCars(N){
    const cars=[];
    for(let i=0;i<N;i++){
        cars.push(new Car(road.getLaneCenter(1),START_Y,CAR_WIDTH,CAR_HEIGHT,"AI"));
    }
    return cars;
}

function drawHUD(time){
    const alive=cars.filter(c=>!c.damaged).length;
    const dist=Math.max(0,Math.round(START_Y-bestCar.y));
    const gen=genStats.generation+(generationEnded?0:1);

    // The box grows to fit the "All crashed" line when a generation ends.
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
        carCtx.fillText("All crashed — save & restart",12,93);
    }
    carCtx.restore();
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

// Moves the speed selector one step up (+1) or down (-1).
function changeSimSpeed(direction){
    const el=document.getElementById("simSpeed");
    if(!el) return;
    const index=SIM_SPEEDS.indexOf(getSimSpeed());
    const next=Math.max(0,Math.min(SIM_SPEEDS.length-1,index+direction));
    el.value=String(SIM_SPEEDS[next]);
}

function toggleTrainingPause(){
    trainingPaused=!trainingPaused;
}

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
