// The saved best brain: loading it into new cars, saving and deleting it.

window.addEventListener("load",updateBestDistanceLabel);

function applyBrain(carList){
    const saved=readStoredJSON("bestBrain",null);
    if(!saved || !carList.length) return;
    if(!isCompatibleBrain(saved,carList[0].brain)){
        console.warn("Saved brain does not match the network shape; starting fresh.");
        return;
    }
    const rate=getMutationRate();
    for(let i=0;i<carList.length;i++){
        carList[i].brain=NeuralNetwork.clone(saved);
        if(i!=0){
            NeuralNetwork.mutate(carList[i].brain,rate);
        }
    }
}

function getSavedBestDistance(){
    const value=Number(localStorage.getItem("bestDistance"));
    return Number.isFinite(value) && value>0 ? value : 0;
}

function updateBestDistanceLabel(){
    const el=document.getElementById("bestDistance");
    if(!el) return;
    const best=getSavedBestDistance();
    el.textContent="Best: "+(best>0 ? Math.round(best)+"px" : "–")+
        (hallOfFame.length ? "  HoF "+hallOfFame.length : "");
    renderHallOfFamePanel();
}

// Saves `brain` as the best brain if it went further than the saved one.
// Returns true when it was saved.
function keepIfBest(brain,distance){
    if(distance<=getSavedBestDistance()) return false;
    localStorage.setItem("bestBrain",JSON.stringify(brain));
    localStorage.setItem("bestDistance",String(Math.round(distance)));
    updateBestDistanceLabel();
    return true;
}

// Saves the leader's brain with the furthest distance it reached (the same
// measure auto-evolve uses). If the saved brain went further, asks first:
// overwriting it by accident throws away the better brain.
function save(){
    const dist=Math.round(Genetics.fitnessOf(bestCar,START_Y));
    const saved=Math.round(getSavedBestDistance());
    if(saved>dist && localStorage.getItem("bestBrain") &&
        !confirm("The saved brain reached "+saved+"px, further than the leader's "+
            dist+"px. Replace it with the leader's brain anyway?")){
        showToast("Kept the saved brain ("+saved+"px).");
        return;
    }
    localStorage.setItem("bestBrain",
        JSON.stringify(bestCar.brain));
    localStorage.setItem("bestDistance",String(dist));
    updateBestDistanceLabel();
    showToast("Saved the leader's brain ("+dist+"px). Restart to train from it.");
}

function discard(){
    if(!localStorage.getItem("bestBrain")){
        showToast("There is no saved brain to delete.");
        return;
    }
    if(!confirm("Delete the saved brain? Training will start over from random brains.")) return;
    localStorage.removeItem("bestBrain");
    localStorage.removeItem("bestDistance");
    localStorage.removeItem("hallOfFame");
    hallOfFame=new HallOfFame(HALL_OF_FAME_SIZE);
    updateBestDistanceLabel();
    showToast("Saved brain deleted. The next restart uses random brains.");
}
