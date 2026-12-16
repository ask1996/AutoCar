// Clicking and hovering cars on the paused replay.

// Mirrors the translate() in renderReplayFrame, plus CSS-size scaling in case
// the canvas is displayed at a different size than its backing store.
function replayClickToWorld(clientX,clientY,frame){
    const rect=carCanvas.getBoundingClientRect();
    const cx=(clientX-rect.left)*(carCanvas.width/(rect.width || carCanvas.width));
    const cy=(clientY-rect.top)*(carCanvas.height/(rect.height || carCanvas.height));
    return {x:cx,y:cy+frame.y-carCanvas.height*0.7};
}

// Hit-test in reverse draw order so the car painted on top wins: the leader
// first, then the pack from last-drawn to first-drawn.
function hitTestReplayFrame(frame,pt){
    if(pointInPolygon(pt,polygonAt(frame.x,frame.y,frame.angle,CAR_WIDTH,CAR_HEIGHT))) return -1;
    const pack=frame.pack || [];
    for(let i=pack.length-1;i>=0;i--){
        const [x,y,angle]=pack[i];
        if(pointInPolygon(pt,polygonAt(x,y,angle,CAR_WIDTH,CAR_HEIGHT))) return i;
    }
    return null;
}

function onReplayCanvasClick(event){
    if(!replaying || !replayPaused || !lastRunFrames) return;
    const frame=lastRunFrames[replayIndex];
    const hit=hitTestReplayFrame(frame,replayClickToWorld(event.clientX,event.clientY,frame));
    selectedGhost=(hit===selectedGhost)?null:hit;
    renderReplayFrame(frame);
}

function onReplayCanvasHover(event){
    if(!replaying || !replayPaused || !lastRunFrames){
        carCanvas.style.cursor="";
        return;
    }
    const frame=lastRunFrames[replayIndex];
    const hit=hitTestReplayFrame(frame,replayClickToWorld(event.clientX,event.clientY,frame));
    carCanvas.style.cursor=hit===null?"":"pointer";
}

carCanvas.addEventListener("click",onReplayCanvasClick);
carCanvas.addEventListener("mousemove",onReplayCanvasHover);
