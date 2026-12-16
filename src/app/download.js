// Saves text as a file through a temporary link, the way every Export
// button in the app downloads its JSON or CSV.
function downloadTextFile(fileName,text,type="application/json"){
    const blob=new Blob([text],{type});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.href=url;
    a.download=fileName;
    a.click();
    URL.revokeObjectURL(url);
}
