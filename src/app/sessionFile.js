// Training session files: everything this browser has learned in one file
// (saved brain and distance, hall of fame, generation history, custom
// presets and the training settings), so training can move to another
// machine or be backed up. Importing checks every part on its own: a part
// that is broken is reported and skipped, the rest is restored.

const SESSION_FILE_TYPE="self-driving-car/session";
const SESSION_FILE_VERSION=1;

function buildSessionFile(state){
    const file={
        type:SESSION_FILE_TYPE,
        version:SESSION_FILE_VERSION,
        createdAt:(state.now || new Date()).toISOString(),
        settings:state.settings || {},
        presets:state.presets || {},
        statsHistory:state.statsHistory || [],
        hallOfFame:state.hallOfFame || [],
    };
    if(state.bestBrain){
        file.bestBrain=state.bestBrain;
        file.bestDistance=Math.max(0,Math.round(state.bestDistance || 0));
    }
    return file;
}

function sessionFileName(date){
    return "session-"+(date || new Date()).toISOString().slice(0,10)+".json";
}

// Generation history entries keep the fields GenerationStats writes; any
// entry without a whole generation number and a finite distance is
// dropped.
function sanitizeStatsHistory(history){
    if(!Array.isArray(history)) return [];
    const out=[];
    for(const e of history){
        if(!e || !Number.isInteger(e.gen) || e.gen<0 || !Number.isFinite(e.distance)) continue;
        const entry={gen:e.gen,distance:Math.max(0,Math.round(e.distance))};
        if(Number.isFinite(e.mean)) entry.mean=Math.round(e.mean);
        if(Number.isFinite(e.median)) entry.median=Math.round(e.median);
        if(Number.isFinite(e.diversity)) entry.diversity=e.diversity;
        if(e.outcomes && typeof e.outcomes==="object"){
            const o={};
            for(const k of ["crashed","stalled","timeout"]){
                if(Number.isInteger(e.outcomes[k]) && e.outcomes[k]>=0) o[k]=e.outcomes[k];
            }
            entry.outcomes=o;
        }
        out.push(entry);
    }
    return out.sort((a,b)=>a.gen-b.gen).slice(-GenerationStats.MAX_HISTORY);
}

// Returns { session, warnings }: `session` holds only parts that passed
// their checks. Throws when the file is not a session file at all.
function parseSessionFile(data,reference){
    if(!data || typeof data!=="object" || data.type!==SESSION_FILE_TYPE){
        throw new Error("not a session file");
    }
    if(data.version!==SESSION_FILE_VERSION){
        throw new Error("unsupported session version "+data.version);
    }
    const warnings=[];
    const session={
        settings:sanitizeSettings(data.settings),
        statsHistory:sanitizeStatsHistory(data.statsHistory),
        presets:{},
        hallOfFame:[],
        bestBrain:null,
        bestDistance:0,
    };

    if(data.bestBrain!==undefined){
        if(isCompatibleBrain(data.bestBrain,reference)){
            session.bestBrain=cleanBrain(data.bestBrain);
            session.bestDistance=Number.isFinite(data.bestDistance) && data.bestDistance>0 ? Math.round(data.bestDistance) : 0;
        }else{
            warnings.push("saved brain: doesn't fit this network");
        }
    }

    if(Array.isArray(data.hallOfFame)){
        data.hallOfFame.forEach((entry,i)=>{
            if(entry && Number.isFinite(entry.fitness) && isCompatibleBrain(entry.brain,reference)){
                session.hallOfFame.push({fitness:entry.fitness,brain:cleanBrain(entry.brain)});
            }else{
                warnings.push("hall of fame #"+(i+1)+": invalid entry");
            }
        });
    }

    if(data.presets && typeof data.presets==="object" && !Array.isArray(data.presets)){
        for(const name of Object.keys(data.presets)){
            try{
                const parsed=parseCheckpointFile(
                    buildCheckpointFile(name,data.presets[name] || {}),name,reference
                );
                session.presets[parsed.name]=parsed.preset;
            }catch(err){
                warnings.push("preset “"+name.slice(0,MAX_PRESET_NAME_LENGTH)+"”: "+err.message);
            }
        }
    }
    return {session,warnings};
}

function currentSessionState(){
    return {
        settings:collectSettings(),
        presets:getCustomPresets(),
        statsHistory:genStats.history,
        hallOfFame:hallOfFame.toJSON(),
        bestBrain:readStoredJSON("bestBrain",null),
        bestDistance:getSavedBestDistance(),
    };
}

function downloadSession(){
    const data=JSON.stringify(buildSessionFile(currentSessionState()),null,2);
    downloadTextFile(sessionFileName(),data,"application/json");
}

// Replaces this browser's training state with `session` and reloads, so
// every part is picked up the same way a normal page load would.
function applySession(session,storage=localStorage){
    if(session.bestBrain){
        storage.setItem("bestBrain",JSON.stringify(session.bestBrain));
        storage.setItem("bestDistance",String(session.bestDistance));
    }else{
        storage.removeItem("bestBrain");
        storage.removeItem("bestDistance");
    }
    storage.setItem("hallOfFame",JSON.stringify(session.hallOfFame));
    storage.setItem("genStats",JSON.stringify(session.statsHistory));
    storage.setItem("customPresets",JSON.stringify(session.presets));
    storage.setItem(SETTINGS_STORAGE_KEY,JSON.stringify(session.settings));
}

// Asks first, then writes the session. Returns true when it was applied;
// the caller reloads the page.
function importSessionText(text){
    const {session,warnings}=parseSessionFile(JSON.parse(text),cars[0].brain);
    if(!confirm("Replace this browser's saved brain, hall of fame, history, presets and settings with this session? The page will reload.")){
        return false;
    }
    applySession(session);
    if(warnings.length>0) alert("Some parts of the session were skipped:\n"+warnings.join("\n"));
    return true;
}

function loadSessionFromFile(event){
    const file=event.target.files[0];
    if(!file) return;
    const reader=new FileReader();
    reader.onload=e=>{
        try{
            if(importSessionText(e.target.result)) location.reload();
        }catch(err){
            alert("Invalid session file: "+err.message);
        }
    };
    reader.readAsText(file);
    event.target.value="";
}
