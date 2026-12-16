// Drag-and-drop import of any file the app writes: the drop overlay and
// reading the dropped files. Routing is in importRouter.js.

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
    if(result.brain==="applied" || result.session==="applied"){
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
