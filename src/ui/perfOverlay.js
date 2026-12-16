// Small frames/steps per second readout in the bottom-left corner of the
// car canvas. Hidden by default; F toggles it.

// "60 fps · 240 steps/s" from a PerfMeter.
function formatPerf(meter){
    return Math.round(meter.fps)+" fps · "+Math.round(meter.stepsPerSecond)+" steps/s";
}

function drawPerfOverlay(ctx,meter){
    const text=formatPerf(meter);
    const height=ctx.canvas.height;
    ctx.save();
    ctx.font="11px monospace";
    const width=ctx.measureText(text).width+12;
    ctx.fillStyle="rgba(0,0,0,0.55)";
    ctx.fillRect(5,height-25,width,20);
    ctx.fillStyle=meter.fps<30?"#ff8a65":"#b9f6ca";
    ctx.textAlign="left";
    ctx.fillText(text,11,height-11);
    ctx.restore();
}
