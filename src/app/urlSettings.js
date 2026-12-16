// Share links: the training settings encoded in the page URL, for example
// index.html?pop=80&mut=0.15&course=endless&seed=highway. Opening such a
// link applies those settings (see restoreSettings in settingsStore.js).
// Only the short query names from SETTINGS_SCHEMA are read, and every
// value is sanitised like a stored one.

function parseSettingsQuery(search,schema=SETTINGS_SCHEMA){
    const params=new URLSearchParams(search || "");
    const raw={};
    for(const [id,spec] of Object.entries(schema)){
        if(spec.query && params.has(spec.query)) raw[id]=params.get(spec.query);
    }
    return sanitizeSettings(raw,schema);
}

// Query string (with leading "?") for `settings`, in schema order so the
// same settings always give the same link. Empty settings give "".
function buildSettingsQuery(settings,schema=SETTINGS_SCHEMA){
    const params=new URLSearchParams();
    for(const [id,spec] of Object.entries(schema)){
        if(!spec.query || !Object.prototype.hasOwnProperty.call(settings,id)) continue;
        const value=sanitizeSetting(spec,settings[id]);
        if(value===undefined) continue;
        params.set(spec.query,spec.type==="bool" ? (value?"1":"0") : String(value));
    }
    const text=params.toString();
    return text ? "?"+text : "";
}

function settingsShareUrl(settings,location=window.location){
    return location.origin+location.pathname+buildSettingsQuery(settings);
}

// "Share" button: copies a link to the current settings. Falls back to a
// prompt the user can copy from when the clipboard is not available
// (file:// pages, older browsers).
async function copySettingsLink(){
    const url=settingsShareUrl(collectSettings());
    try{
        await navigator.clipboard.writeText(url);
        showToast("Link to these settings copied.");
    }catch(err){
        prompt("Copy this link to share the current settings:",url);
    }
    return url;
}
