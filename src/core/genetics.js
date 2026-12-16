// Genetic algorithm over NeuralNetwork brains.
//
// One generation of cars produces a list of entries { brain, fitness }.
// Genetics.nextGeneration turns that list into the brains for the next
// generation:
//
//   1. Elitism: the best `eliteCount` brains are copied unchanged, so the
//      best result found so far can never get worse.
//   2. Selection: every other child gets two parents picked by tournament
//      (the fittest of a few random entries), which favours good brains
//      while still letting weaker ones contribute.
//   3. Crossover: each weight and bias of the child comes from one of the
//      two parents at random (uniform crossover).
//   4. Mutation: the child is mutated with NeuralNetwork.mutate.
//
// Every function that uses randomness takes an `rng` (see random.js) so a
// whole evolution can be replayed from a seed.
class Genetics{
    // How far a car got: the furthest point it reached, not where it ended
    // up, so a car that drives well and then reverses is not punished for
    // the reversing. Never negative.
    static fitnessOf(car,startY){
        const furthest=car.bestY!==undefined?Math.min(car.bestY,car.y):car.y;
        return Math.max(0,startY-furthest);
    }

    // Generations since the best distance last improved, given a stats
    // history ordered oldest first ({ distance } entries). 0 when the most
    // recent generation set a new best or there is no history.
    static stagnation(history){
        let best=-Infinity;
        let since=0;
        for(const entry of history){
            if(entry.distance>best){
                best=entry.distance;
                since=0;
            }else{
                since++;
            }
        }
        return since;
    }

    // Mutation rate that grows while training is stuck: after `patience`
    // generations without a new best, add `step` per further stuck
    // generation, up to `max`. Never lower than `base`, so a user who
    // already chose a high rate keeps it.
    static adaptiveMutationRate(base,stagnant,options={}){
        const {patience=3,step=0.05,max=0.5}=options;
        if(stagnant<patience) return base;
        const boosted=base+step*(stagnant-patience+1);
        return Math.max(base,Math.min(max,boosted));
    }

    // All biases and weights of a brain as one flat array, level by level.
    static genes(brain){
        const out=[];
        for(const level of brain.levels){
            out.push(...level.biases);
            for(const row of level.weights) out.push(...row);
        }
        return out;
    }

    // How different the brains of a population are: the root mean square
    // difference per gene between random pairs, averaged over `samples`
    // pairs. 0 means every sampled pair is identical; two independent
    // random brains (genes uniform in [-1, 1]) score about 0.82. Used to
    // spot a population that has collapsed onto one solution.
    static diversity(brains,options={}){
        const {samples=200,rng=Math.random}=options;
        if(brains.length<2) return 0;
        const vectors=brains.map(Genetics.genes);
        let total=0;
        for(let s=0;s<samples;s++){
            const i=Math.floor(rng()*vectors.length);
            let j=Math.floor(rng()*(vectors.length-1));
            if(j>=i) j++;
            const a=vectors[i],b=vectors[j];
            let sum=0;
            for(let k=0;k<a.length;k++){
                const d=a[k]-b[k];
                sum+=d*d;
            }
            total+=Math.sqrt(sum/a.length);
        }
        return total/samples;
    }

    // Entries sorted fittest first. Ties keep their original order.
    static rank(entries){
        return entries
            .map((entry,index)=>({entry,index}))
            .sort((a,b)=>b.entry.fitness-a.entry.fitness || a.index-b.index)
            .map(item=>item.entry);
    }

    // The fittest of `size` entries drawn at random (with replacement).
    static tournament(entries,size,rng=Math.random){
        let best=null;
        for(let i=0;i<size;i++){
            const pick=entries[Math.floor(rng()*entries.length)];
            if(!best || pick.fitness>best.fitness){
                best=pick;
            }
        }
        return best;
    }

    static sameShape(a,b){
        return a.levels.length===b.levels.length &&
            a.levels.every((level,i)=>
                level.biases.length===b.levels[i].biases.length &&
                level.weights.length===b.levels[i].weights.length &&
                level.weights.every((row,j)=>row.length===b.levels[i].weights[j].length)
            );
    }

    // Uniform crossover: a new brain whose every weight and bias is taken
    // from parent a or parent b with equal chance. The parents are not
    // modified. Throws if the networks have different layer sizes.
    static crossover(a,b,rng=Math.random){
        if(!Genetics.sameShape(a,b)){
            throw new Error("Cannot cross brains with different layer sizes");
        }
        const child=NeuralNetwork.clone(a);
        child.levels.forEach((level,l)=>{
            const other=b.levels[l];
            for(let i=0;i<level.biases.length;i++){
                if(rng()<0.5) level.biases[i]=other.biases[i];
            }
            for(let i=0;i<level.weights.length;i++){
                for(let j=0;j<level.weights[i].length;j++){
                    if(rng()<0.5) level.weights[i][j]=other.weights[i][j];
                }
            }
        });
        return child;
    }

    // Brains for the next generation, `count` of them. The first
    // `eliteCount` are unchanged copies of the fittest brains, in rank
    // order; the rest are mutated children of tournament-selected parents.
    static nextGeneration(entries,options={}){
        const {
            count=entries.length,
            eliteCount=1,
            mutationRate=0.1,
            tournamentSize=3,
            rng=Math.random,
        }=options;
        if(entries.length===0){
            throw new Error("nextGeneration needs at least one entry");
        }
        const ranked=Genetics.rank(entries);
        const brains=[];

        const elites=Math.min(eliteCount,count,ranked.length);
        for(let i=0;i<elites;i++){
            brains.push(NeuralNetwork.clone(ranked[i].brain));
        }

        while(brains.length<count){
            const mother=Genetics.tournament(ranked,tournamentSize,rng);
            const father=Genetics.tournament(ranked,tournamentSize,rng);
            const child=Genetics.crossover(mother.brain,father.brain,rng);
            NeuralNetwork.mutate(child,mutationRate,rng);
            brains.push(child);
        }
        return brains;
    }
}
