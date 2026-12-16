// The two canvases, their 2D contexts and the road drawn on the car canvas.

const carCanvas=document.getElementById("carCanvas");
carCanvas.width=200;
const networkCanvas=document.getElementById("networkCanvas");
networkCanvas.width=300;

const carCtx=carCanvas.getContext("2d");
const networkCtx=networkCanvas.getContext("2d");
const road=new Road(carCanvas.width/2,carCanvas.width*0.9);
// Resizing a canvas reallocates its bitmap and resets every context
// setting, so only do it when the window size actually changes; each frame
// just clears the pixels.
function resizeCanvases(){
    carCanvas.height=window.innerHeight;
    networkCanvas.height=window.innerHeight;
}

function clearCanvases(){
    carCtx.setTransform(1,0,0,1,0,0);
    carCtx.clearRect(0,0,carCanvas.width,carCanvas.height);
    networkCtx.setTransform(1,0,0,1,0,0);
    networkCtx.clearRect(0,0,networkCanvas.width,networkCanvas.height);
}

resizeCanvases();
window.addEventListener("resize",resizeCanvases);
