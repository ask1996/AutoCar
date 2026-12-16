// Export Stats and Clear Stats buttons.

function downloadStats(){
    if(genStats.history.length===0){
        showToast("No generations recorded yet.");
        return;
    }
    const blob=new Blob([GenerationStats.toCSV(genStats.history)],{type:"text/csv"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.href=url;
    a.download="generations-"+genStats.generation+".csv";
    a.click();
    URL.revokeObjectURL(url);
}

function clearStats(){
    genStats.clearHistory();
    showToast("Generation history cleared.");
}
