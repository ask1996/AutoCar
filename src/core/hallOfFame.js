// The best brains ever seen, across generations and page reloads: at most
// `size` entries, fittest first, no two with identical genes. Auto-evolve
// adds each generation's best and re-introduces a hall-of-fame brain now
// and then, so a strong brain from long ago is not lost when the
// population drifts away from it.
class HallOfFame{
    constructor(size=5,entries=[]){
        if(!(size>=1)) throw new Error("HallOfFame size must be at least 1");
        this.size=size;
        this.entries=[];
        for(const entry of entries) this.add(entry.brain,entry.fitness);
    }

    static #key(brain){
        return Genetics.genes(brain).join(",");
    }

    // Adds a copy of `brain` if it is fit enough to be kept. A brain that is
    // already in the hall only updates its fitness when the new one is
    // higher. Returns true if the hall changed.
    add(brain,fitness){
        if(!Number.isFinite(fitness)) return false;
        const key=HallOfFame.#key(brain);
        const existing=this.entries.find(e=>e.key===key);
        if(existing){
            if(fitness<=existing.fitness) return false;
            existing.fitness=fitness;
        }else{
            if(this.entries.length>=this.size &&
                fitness<=this.entries[this.entries.length-1].fitness){
                return false;
            }
            this.entries.push({key,fitness,brain:NeuralNetwork.clone(brain)});
        }
        this.entries.sort((a,b)=>b.fitness-a.fitness);
        this.entries.length=Math.min(this.entries.length,this.size);
        return true;
    }

    get length(){
        return this.entries.length;
    }

    best(){
        return this.entries[0] || null;
    }

    // A copy of the brain at `index` (wrapping around), or null if empty.
    brainAt(index){
        if(this.entries.length===0) return null;
        const i=((index%this.entries.length)+this.entries.length)%this.entries.length;
        return NeuralNetwork.clone(this.entries[i].brain);
    }

    toJSON(){
        return this.entries.map(({fitness,brain})=>({fitness,brain}));
    }

    // Rebuilds a hall from toJSON() output, keeping only entries that pass
    // `isValid(brain)` (for example a network-shape check).
    static fromJSON(data,size=5,isValid=()=>true){
        const entries=Array.isArray(data)
            ? data.filter(e=>e && Number.isFinite(e.fitness) && e.brain && isValid(e.brain))
            : [];
        return new HallOfFame(size,entries);
    }
}
