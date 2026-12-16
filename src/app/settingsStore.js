// Remembers the training settings across page reloads. Every change to a
// control in SETTINGS_SCHEMA is saved to localStorage; on load the saved
// values are put back before the first generation is created, so a
// reload continues with the same population, course and options.

const SETTINGS_STORAGE_KEY="trainingSettings";

function loadStoredSettings(storage=localStorage){
    let raw=null;
    try{
        raw=JSON.parse(storage.getItem(SETTINGS_STORAGE_KEY));
    }catch(err){
        console.warn("Ignoring unreadable stored settings:",err);
    }
    return sanitizeSettings(raw);
}

function saveSettings(settings,storage=localStorage){
    storage.setItem(SETTINGS_STORAGE_KEY,JSON.stringify(sanitizeSettings(settings)));
}

function forgetStoredSettings(storage=localStorage){
    storage.removeItem(SETTINGS_STORAGE_KEY);
}

// Saves after a control changes. Listens on the document so controls added
// later are covered too; only ids in the schema are stored.
function watchSettingChanges(doc=document){
    const handler=event=>{
        const id=event.target && event.target.id;
        if(!id || !Object.prototype.hasOwnProperty.call(SETTINGS_SCHEMA,id)) return;
        saveSettings(collectSettings(doc));
    };
    doc.addEventListener("change",handler);
    doc.addEventListener("input",handler);
}

// Stored settings first, then share-link settings from the URL on top, so
// opening a shared link wins over what this browser remembered.
function restoreSettings(doc=document,location=window.location){
    const stored=loadStoredSettings();
    const fromUrl=typeof parseSettingsQuery==="function" ? parseSettingsQuery(location.search) : {};
    const settings={...stored,...fromUrl};
    applySettingsToPage(settings,doc);
    if(Object.keys(fromUrl).length>0) saveSettings(collectSettings(doc));
    return settings;
}
