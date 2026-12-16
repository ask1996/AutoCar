// Every training setting the page lets you change, keyed by the id of its
// form element. Settings persistence (settingsStore.js) and share links
// (urlSettings.js) both go through this table, so a value read from
// localStorage or a URL is checked the same way before it reaches a
// control.
//
// type:  "number" (float), "int", "choice" (one of `choices`), "text" or
//        "bool" (checkbox)
// label: id of the element that shows the value next to a slider
// query: short name used in share links (?pop=80&mut=0.15)
const SETTINGS_SCHEMA={
    mutationRate:{type:"number",min:0,max:1,label:"mutationValue",digits:2,query:"mut"},
    populationSize:{type:"int",min:20,max:200,step:10,label:"popValue",query:"pop"},
    simSpeed:{type:"choice",choices:["1","2","4","8","16"],query:"speed"},
    course:{type:"choice",choices:["classic","endless"],query:"course"},
    courseSeed:{type:"text",maxLength:20,query:"seed"},
    courseRamp:{type:"bool",query:"ramp"},
    courseRotate:{type:"bool",query:"rotate"},
    autoEvolve:{type:"bool",query:"auto"},
    adaptiveMutation:{type:"bool",query:"adapt"},
    replayPackSize:{type:"int",min:0,max:20,label:"packValue",query:"ghosts"},
};

// The value `raw` normalised for `spec`, or undefined when it cannot be
// used. Numbers are clamped into range and ints snapped to the slider
// step, so an old or hand-edited value still lands on a valid position.
function sanitizeSetting(spec,raw){
    if(!spec || raw===undefined || raw===null) return undefined;
    switch(spec.type){
        case "number":
        case "int":{
            const value=typeof raw==="number" ? raw : (typeof raw==="string" && raw.trim()!=="" ? Number(raw) : NaN);
            if(!Number.isFinite(value)) return undefined;
            let clamped=Math.min(spec.max,Math.max(spec.min,value));
            if(spec.type==="int"){
                const step=spec.step || 1;
                clamped=spec.min+Math.round((clamped-spec.min)/step)*step;
                clamped=Math.min(spec.max,clamped);
            }else if(spec.digits!==undefined){
                const scale=10**spec.digits;
                clamped=Math.round(clamped*scale)/scale;
            }
            return clamped;
        }
        case "choice":{
            const value=String(raw);
            return spec.choices.includes(value) ? value : undefined;
        }
        case "text":{
            if(typeof raw!=="string" && typeof raw!=="number") return undefined;
            const value=String(raw).trim().slice(0,spec.maxLength);
            return value==="" ? undefined : value;
        }
        case "bool":
            if(typeof raw==="boolean") return raw;
            if(raw==="1" || raw==="true" || raw===1) return true;
            if(raw==="0" || raw==="false" || raw===0) return false;
            return undefined;
        default:
            return undefined;
    }
}

// Only the known, valid entries of `raw` ({ id: value }), normalised.
function sanitizeSettings(raw,schema=SETTINGS_SCHEMA){
    const out={};
    if(!raw || typeof raw!=="object" || Array.isArray(raw)) return out;
    for(const id of Object.keys(schema)){
        if(!Object.prototype.hasOwnProperty.call(raw,id)) continue;
        const value=sanitizeSetting(schema[id],raw[id]);
        if(value!==undefined) out[id]=value;
    }
    return out;
}

// The text a slider's value label shows for `value`.
function formatSettingLabel(spec,value){
    return spec.digits!==undefined ? Number(value).toFixed(spec.digits) : String(value);
}

// Current value of every control on the page that exists.
function collectSettings(doc=document,schema=SETTINGS_SCHEMA){
    const out={};
    for(const [id,spec] of Object.entries(schema)){
        const el=doc.getElementById(id);
        if(!el) continue;
        const value=sanitizeSetting(spec,spec.type==="bool" ? el.checked : el.value);
        if(value!==undefined) out[id]=value;
    }
    return out;
}

// Writes `settings` (already sanitised) into the controls and their value
// labels. Does not restart the simulation: callers decide that.
function applySettingsToPage(settings,doc=document,schema=SETTINGS_SCHEMA){
    for(const [id,value] of Object.entries(settings)){
        const spec=schema[id];
        const el=spec && doc.getElementById(id);
        if(!el) continue;
        if(spec.type==="bool") el.checked=value;
        else el.value=String(value);
        const label=spec.label && doc.getElementById(spec.label);
        if(label) label.textContent=formatSettingLabel(spec,value);
    }
}
