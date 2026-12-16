// Replay playback: start, pause, scrub, step and draw a recorded frame.

function startReplay(){
    if(!lastRunFrames || lastRunFrames.length===0) return;
    replaying=true;
    replayPaused=false;
    replayIndex=0;
    selectedGhost=null;

    const replayBtn=document.getElementById("replayBtn");
    if(replayBtn) replayBtn.disabled=true;

    const pauseBtn=document.getElementById("replayPauseBtn");
    if(pauseBtn){
        pauseBtn.disabled=false;
        pauseBtn.textContent="Pause";
    }

    const scrub=document.getElementById("replayScrub");
    if(scrub){
        scrub.max=lastRunFrames.length-1;
        scrub.value=0;
        scrub.disabled=false;
    }
}

function toggleReplayPause(){
    if(!replaying) return;
    replayPaused=!replayPaused;
    const pauseBtn=document.getElementById("replayPauseBtn");
    if(pauseBtn) pauseBtn.textContent=replayPaused?"Play":"Pause";
}

function scrubReplay(value){
    if(!lastRunFrames || lastRunFrames.length===0) return;
    replaying=true;
    replayPaused=true;
    replayIndex=Math.min(parseInt(value),lastRunFrames.length-1);

    const replayBtn=document.getElementById("replayBtn");
    if(replayBtn) replayBtn.disabled=true;

    const pauseBtn=document.getElementById("replayPauseBtn");
    if(pauseBtn){
        pauseBtn.disabled=false;
        pauseBtn.textContent="Play";
    }
}

function updateScrubBar(){
    const scrub=document.getElementById("replayScrub");
    if(scrub) scrub.value=replayIndex;
}

function renderReplayFrame(frame){
    clearCanvases();

    carCtx.save();
    carCtx.translate(0,-frame.y+carCanvas.height*0.7);
    road.draw(carCtx);
    if(Array.isArray(frame.traffic)){
        // Traffic where it was when this frame was recorded.
        carCtx.fillStyle="red";
        for(const [x,y] of frame.traffic){
            drawPolygon(carCtx,polygonAt(x,y,0,CAR_WIDTH,CAR_HEIGHT));
        }
    }else{
        // Replays from before traffic was recorded: best effort.
        for(let i=0;i<traffic.length;i++){
            traffic[i].draw(carCtx,"red");
        }
    }

    const pack=frame.pack || [];
    let packCrashed=0;
    carCtx.globalAlpha=0.35;
    for(const [x,y,angle,damaged] of pack){
        if(damaged) packCrashed++;
        carCtx.fillStyle=damaged?"gray":"blue";
        drawPolygon(carCtx,polygonAt(x,y,angle,CAR_WIDTH,CAR_HEIGHT));
    }
    carCtx.globalAlpha=1;

    carCtx.fillStyle="#ffd600";
    drawPolygon(carCtx,polygonAt(frame.x,frame.y,frame.angle,CAR_WIDTH,CAR_HEIGHT));

    const info=ghostInfo(frame,selectedGhost);
    if(info){
        carCtx.strokeStyle="#ff4081";
        carCtx.lineWidth=3;
        const poly=polygonAt(info.x,info.y,info.angle,CAR_WIDTH,CAR_HEIGHT);
        carCtx.beginPath();
        carCtx.moveTo(poly[0].x,poly[0].y);
        for(let i=1;i<poly.length;i++) carCtx.lineTo(poly[i].x,poly[i].y);
        carCtx.closePath();
        carCtx.stroke();
    }
    carCtx.restore();

    const hudHeight=(pack.length?58:40)+(info?36:0);
    carCtx.save();
    carCtx.fillStyle="rgba(0,0,0,0.55)";
    carCtx.fillRect(5,5,190,hudHeight);
    carCtx.font="bold 12px monospace";
    carCtx.fillStyle="#ffd600";
    carCtx.fillText(replayPaused?"Replay (paused)":"Replay",12,22);
    carCtx.font="12px monospace";
    carCtx.fillStyle="#fff";
    carCtx.fillText("Frame "+(replayIndex+1)+" / "+lastRunFrames.length,12,40);
    if(pack.length){
        carCtx.fillStyle="#aaa";
        carCtx.fillText("Pack:  "+pack.length+" ("+packCrashed+" crashed)",12,56);
    }
    if(info){
        const top=pack.length?74:56;
        carCtx.fillStyle="#ff4081";
        carCtx.fillText("#"+info.rank+(info.rank===1?" leader":"")+(info.damaged?" (crashed)":""),12,top);
        carCtx.fillStyle="#fff";
        carCtx.fillText("Dist "+info.dist+"px"+(info.rank===1?"":"  gap -"+info.gap),12,top+16);
    }
    carCtx.restore();
}

// Rank/distance readout for the selected car at this frame, or null if the
// selection doesn't exist here (e.g. a shorter pack in an imported replay).
function ghostInfo(frame,selection){
    if(selection===null || !frame) return null;
    let x,y,angle,damaged;
    if(selection===-1){
        ({x,y,angle}=frame);
        damaged=0;
    }else{
        const entry=(frame.pack || [])[selection];
        if(!entry) return null;
        [x,y,angle,damaged]=entry;
    }
    return {
        rank:selection+2,
        x,y,angle,
        damaged:!!damaged,
        dist:Math.max(0,Math.round(START_Y-y)),
        gap:Math.round(y-frame.y)
    };
}

function drawReplayFrame(){
    renderReplayFrame(lastRunFrames[replayIndex]);
    updateScrubBar();

    if(replayPaused) return;

    replayIndex++;
    if(replayIndex>=lastRunFrames.length){
        replaying=false;
        replayPaused=false;
        const replayBtn=document.getElementById("replayBtn");
        if(replayBtn) replayBtn.disabled=false;
        const pauseBtn=document.getElementById("replayPauseBtn");
        if(pauseBtn) pauseBtn.disabled=true;
    }
}

function stepReplay(delta){
    if(!replaying || !replayPaused || !lastRunFrames) return;
    replayIndex=Math.min(Math.max(replayIndex+delta,0),lastRunFrames.length-1);
    renderReplayFrame(lastRunFrames[replayIndex]);
    updateScrubBar();
}
