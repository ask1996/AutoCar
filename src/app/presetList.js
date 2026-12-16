// The custom preset list in the side panel and its Import File button.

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
