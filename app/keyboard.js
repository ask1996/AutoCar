// Keyboard shortcuts.

// S = Save, R = Restart, P = pause training, Space = pause the replay.
// Ignored while typing in a field or with a
// modifier held, so Ctrl+S / Ctrl+R keep their browser meaning.
document.addEventListener("keydown",(event)=>{
    if(event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    const tag=event.target && event.target.tagName;
    if(tag==="INPUT" || tag==="TEXTAREA" || tag==="SELECT") return;
    const key=event.key.toLowerCase();
    if(key==="s"){
        event.preventDefault();
        save();
    }else if(key==="r"){
        event.preventDefault();
        restartSim();
    }else if(key==="+" || key==="=" || key==="-"){
        event.preventDefault();
        changeSimSpeed(key==="-" ? -1 : 1);
    }else if(key==="p"){
        event.preventDefault();
        toggleTrainingPause();
    }else if(key===" " && replaying){
        event.preventDefault();
        toggleReplayPause();
    }
});

document.addEventListener("keydown",(event)=>{
    if(!replaying || !replayPaused) return;
    if(event.key==="ArrowLeft"){
        event.preventDefault();
        stepReplay(-1);
    }else if(event.key==="ArrowRight"){
        event.preventDefault();
        stepReplay(1);
    }
});
