// Keyboard help: "?" (or H) opens a panel listing every shortcut, Esc or
// another "?" closes it. The list is plain data so the panel, the tests
// and the README stay in step.

const KEYBOARD_SHORTCUTS=[
    {keys:["S"],action:"Save the leader's brain"},
    {keys:["R"],action:"Restart the generation"},
    {keys:["B"],action:"Benchmark the saved brain on unseen roads"},
    {keys:["P"],action:"Pause or resume training"},
    {keys:["+","-"],action:"Faster or slower simulation"},
    {keys:["F"],action:"Show or hide the performance meter"},
    {keys:["Space"],action:"Pause or resume the replay"},
    {keys:["←","→"],action:"Step the paused replay one frame"},
    {keys:["?","H"],action:"Show or hide this help"},
    {keys:["Esc"],action:"Close this help"},
];

// "S", "+ / -", "← / →": how a shortcut's keys are shown.
function formatShortcutKeys(keys){
    return keys.join(" / ");
}

function isHelpOpen(doc=document){
    const overlay=doc.getElementById("helpOverlay");
    return !!(overlay && overlay.classList.contains("visible"));
}

function renderHelpOverlay(doc=document,shortcuts=KEYBOARD_SHORTCUTS){
    const list=doc.getElementById("shortcutList");
    if(!list) return;
    list.innerHTML="";
    for(const shortcut of shortcuts){
        const keys=doc.createElement("dt");
        keys.textContent=formatShortcutKeys(shortcut.keys);
        const action=doc.createElement("dd");
        action.textContent=shortcut.action;
        list.appendChild(keys);
        list.appendChild(action);
    }
}

function setHelpOpen(open,doc=document){
    const overlay=doc.getElementById("helpOverlay");
    if(!overlay) return;
    if(open) renderHelpOverlay(doc);
    overlay.classList.toggle("visible",open);
    overlay.setAttribute("aria-hidden",open?"false":"true");
}

function toggleHelp(doc=document){
    setHelpOpen(!isHelpOpen(doc),doc);
}
