// Export Stats and Clear Stats buttons.

function downloadStats(){
    if(genStats.history.length===0){
        showToast("No generations recorded yet.");
        return;
    }
    downloadTextFile("generations-"+genStats.generation+".csv",GenerationStats.toCSV(genStats.history),"text/csv");
}

function clearStats(){
    genStats.clearHistory();
    renderHallOfFamePanel();
    showToast("Generation history cleared.");
}
