// Safe access to JSON stored in localStorage.

// Parses JSON from localStorage, returning `fallback` when the key is missing
// or the stored text is not valid JSON (hand-edited, truncated by a full
// quota, written by an older version), so one bad entry cannot stop the page
// from loading.
function readStoredJSON(key,fallback){
    const raw=localStorage.getItem(key);
    if(raw===null) return fallback;
    try{
        return JSON.parse(raw);
    }catch(err){
        console.warn('Ignoring unreadable localStorage "'+key+'":',err);
        return fallback;
    }
}
