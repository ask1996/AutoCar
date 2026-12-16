// Short status messages shown at the bottom of the page.

let toastTimer=null;
function showToast(message,isError){
    const toast=document.getElementById("importToast");
    if(!toast || !message) return;
    toast.textContent=message;
    toast.classList.toggle("error",!!isError);
    toast.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>toast.classList.remove("visible"),3500);
}
