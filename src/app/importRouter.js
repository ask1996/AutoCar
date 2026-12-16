// Decides what kind of file the app is looking at and imports a batch of
// them. No DOM wiring here; dropImport.js and presetList.js call into it.

// The app writes several kinds of JSON and each has its own Import button. A file
// dropped anywhere on the page is routed by what is inside it, not by its name
// (people rename downloads), using the same validators the buttons use.

// "session" | "checkpoint" | "bundle" | "brain" | "replay" | null, from the parsed JSON alone. This
// only decides where a file goes; the importer it is routed to still validates
// every field, so a file that is shaped right but broken still gets a precise
// error from the right place.
function classifyImportData(data){
    if(Array.isArray(data)) return "replay";
    if(!data || typeof data!=="object") return null;
    if(data.type===SESSION_FILE_TYPE) return "session";
    if(data.type===CHECKPOINT_FILE_TYPE) return "checkpoint";
    if(data.type===BUNDLE_FILE_TYPE) return "bundle";
    if(Array.isArray(data.levels)) return "brain";
    return null;
}

const IMPORT_KIND_LABEL={session:"training session",checkpoint:"checkpoint",bundle:"preset bundle",brain:"brain",replay:"replay"};

// Imports a batch of {name,text} files. Checkpoints and the replay are applied
// first because they don't need a reload; a brain is applied last, after a
// confirm(), because writing it reloads the page. Returns a summary
// {added:[], replay:null|frames, brain:"applied"|"declined"|null, errors:[]}
// so the caller (and the tests) can see exactly what happened.
function importDroppedTexts(files){
    const result={added:[],replay:null,brain:null,session:null,errors:[]};
    // A session replaces everything else, so it is only accepted on its own.
    if(files.length===1){
        let data=null;
        try{ data=JSON.parse(files[0].text); }catch(err){ /* reported below */ }
        if(classifyImportData(data)==="session"){
            try{
                result.session=importSessionText(files[0].text) ? "applied" : "declined";
            }catch(err){
                result.errors.push(files[0].name+": "+err.message);
            }
            return result;
        }
    }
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
        }else if(kind==="session"){
            result.errors.push(file.name+": skipped, drop a session file on its own");
        }else{
            result.errors.push(file.name+": not a brain, replay, checkpoint, preset bundle or session file from this app");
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
    if(result.session==="declined") parts.push("Session not imported");
    return parts.join(" \u00b7 ");
}
