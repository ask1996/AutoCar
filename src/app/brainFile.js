// Exporting and importing bare brain files.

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
