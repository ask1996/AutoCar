// Benchmark: drives one brain, unmutated and alone, on endless roads it
// has never trained on, and reports how far it gets on each.
//
// Training roads use the seed "<base>" (or "<base>#N" with a new road each
// generation), so a brain can learn one road by heart. Benchmark roads use
// "<base>/bench-1", "<base>/bench-2", ...: the same kind of road, but never
// one the population was trained on, so a good score means the brain has
// learned to drive rather than memorised a course.

// One brain on one benchmark road. Each tick runs in the same order as
// stepSimulation (traffic upkeep, traffic moves, the car moves and senses,
// the stall check, the time limit) with no drawing and no page access.
// step(n) runs at most n ticks, so a page can spread a long road over
// several frames instead of freezing while it runs.
class BenchmarkRoad{
    constructor(brain,options){
        const {
            road,
            seed,
            startY,
            carWidth=30,
            carHeight=50,
            maxFrames=3600,
            stallFrames=300,
            rampDistance=0,
        }=options;
        Object.assign(this,{road,seed,startY,maxFrames,stallFrames});
        this.car=new Car(road.getLaneCenter(1),startY,carWidth,carHeight,"AI");
        // A copy: feedForward writes into the brain it runs.
        this.car.brain=NeuralNetwork.clone(brain);
        this.generator=new TrafficGenerator({
            road,
            rng:createRng(seed),
            firstRowY:startY-200,
            carWidth,
            carHeight,
            rampDistance,
        });
        this.traffic=this.generator.update(startY);
        this.frames=0;
    }

    get done(){
        return this.car.damaged;
    }

    // Runs up to `steps` ticks. Returns true once the car is out: crashed,
    // stalled, or still driving when maxFrames ran out ("timeout").
    step(steps=Infinity){
        for(let n=0;n<steps && !this.car.damaged && this.frames<this.maxFrames;n++){
            this.#tick();
        }
        if(!this.car.damaged && this.frames>=this.maxFrames){
            this.car.retire("timeout");
        }
        return this.car.damaged;
    }

    #tick(){
        this.traffic=this.generator.update(this.car.y);
        for(let i=0;i<this.traffic.length;i++){
            this.traffic[i].update(this.road.borders,[]);
        }
        this.car.update(this.road.borders,this.traffic);
        this.car.checkStall(this.stallFrames);
        this.frames++;
    }

    // { seed, distance, outcome, frames }. outcome is "crashed", "stalled"
    // or "timeout"; distance is the furthest point reached, in whole px.
    result(){
        return {
            seed:this.seed,
            distance:Math.round(Genetics.fitnessOf(this.car,this.startY)),
            outcome:this.car.retiredBy || "crashed",
            frames:this.frames,
        };
    }
}

class Benchmark{
    // Roads driven by one benchmark run.
    static DEFAULT_ROADS=10;

    // Seeds of the benchmark roads for a course seed, in order.
    static seeds(baseSeed,count=Benchmark.DEFAULT_ROADS){
        const base=String(baseSeed).trim() || "1";
        return Array.from({length:count},(_,i)=>base+"/bench-"+(i+1));
    }

    // Drives `brain` on the road built from options.seed in one go. The
    // brain is copied first, so the caller's brain is never modified.
    static runRoad(brain,options){
        const run=new BenchmarkRoad(brain,options);
        run.step();
        return run.result();
    }

    // Drives every benchmark road for `baseSeed` in one go and summarises
    // them. options go to BenchmarkRoad, plus `roads` (how many).
    static run(brain,baseSeed,options={}){
        const {roads=Benchmark.DEFAULT_ROADS,...roadOptions}=options;
        const results=Benchmark.seeds(baseSeed,roads).map(
            seed=>Benchmark.runRoad(brain,{...roadOptions,seed})
        );
        return {results,summary:Benchmark.summarize(results)};
    }

    // Mean, worst and best distance (whole px) of a list of road results,
    // and how many roads ended each way.
    static summarize(results){
        const outcomes={crashed:0,stalled:0,timeout:0};
        if(results.length===0){
            return {roads:0,mean:0,worst:0,best:0,outcomes};
        }
        let total=0;
        let worst=Infinity;
        let best=-Infinity;
        for(const result of results){
            total+=result.distance;
            worst=Math.min(worst,result.distance);
            best=Math.max(best,result.distance);
            if(result.outcome in outcomes) outcomes[result.outcome]++;
        }
        return {
            roads:results.length,
            mean:Math.round(total/results.length),
            worst:Math.round(worst),
            best:Math.round(best),
            outcomes,
        };
    }

    // A summary as short lines, for the side panel (one per line) or a
    // status message (joined).
    static describe(summary){
        if(!summary.roads) return ["No roads driven"];
        return [
            "mean "+summary.mean+"px",
            "worst "+summary.worst+"px · best "+summary.best+"px",
            summary.outcomes.timeout+"/"+summary.roads+" lasted to the time limit",
        ];
    }
}
