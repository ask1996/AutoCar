// Seeded pseudo-random numbers, so a training run, a traffic course or a
// test can be repeated exactly. Every consumer takes an `rng` function that
// returns a float in [0, 1), the same contract as Math.random, so passing
// Math.random keeps the old non-reproducible behaviour.

// Turns any string or number into a 32-bit unsigned integer seed
// (FNV-1a hash), so users can type a word like "highway" as a seed.
function hashSeed(seed){
    const text=String(seed);
    let hash=0x811c9dc5;
    for(let i=0;i<text.length;i++){
        hash^=text.charCodeAt(i);
        hash=Math.imul(hash,0x01000193);
    }
    return hash>>>0;
}

// mulberry32: small, fast, and good enough for a simulation. Not suitable
// for anything security related.
function createRng(seed){
    let state=hashSeed(seed);
    return function rng(){
        state=(state+0x6D2B79F5)>>>0;
        let t=state;
        t=Math.imul(t^(t>>>15),t|1);
        t^=t+Math.imul(t^(t>>>7),t|61);
        return ((t^(t>>>14))>>>0)/4294967296;
    };
}

// Integer in [min, max] inclusive.
function randomInt(rng,min,max){
    return min+Math.floor(rng()*(max-min+1));
}

// Fisher-Yates shuffle of a copy of `items`.
function shuffled(rng,items){
    const copy=items.slice();
    for(let i=copy.length-1;i>0;i--){
        const j=Math.floor(rng()*(i+1));
        [copy[i],copy[j]]=[copy[j],copy[i]];
    }
    return copy;
}
