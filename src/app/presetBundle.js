// Preset bundles: every custom preset in one file.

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
