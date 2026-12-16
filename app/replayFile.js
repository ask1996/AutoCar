// Exporting and importing replay files.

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
