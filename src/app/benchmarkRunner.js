// The Benchmark button (B): drives the saved brain, or the leader's brain
// when nothing is saved, on unseen endless roads and shows how it did.
// Roads run a slice at a time between frames, so training and drawing
// carry on while it runs. The live simulation is not touched.

// Ticks per slice: about 25ms of work, short enough not to drop frames.
const BENCHMARK_TICKS_PER_SLICE=600;

// The run in progress, or null.
let benchmarkRun=null;

// The brain to benchmark and how to call it in messages.
function benchmarkSubject(){
    const saved=readStoredJSON("bestBrain",null);
    if(saved && isCompatibleBrain(saved,cars[0].brain)){
        return {brain:saved,label:"Saved brain"};
    }
    return {brain:NeuralNetwork.clone(bestCar.brain),label:"Leader's brain"};
}

function benchmarkRoadOptions(){
    return {
        road,
        startY:START_Y,
        carWidth:CAR_WIDTH,
        carHeight:CAR_HEIGHT,
        maxFrames:MAX_GENERATION_FRAMES,
        stallFrames:STALL_FRAMES,
        rampDistance:isCourseRamped()?COURSE_RAMP_DISTANCE:0,
    };
}

function setBenchmarkStatus(text){
    const el=document.getElementById("benchmarkResult");
    if(el) el.textContent=text;
}

function setBenchmarkBusy(busy){
    const button=document.getElementById("benchmarkBtn");
    if(button){
        button.disabled=busy;
        button.textContent=busy?"Benchmarking…":"Benchmark";
    }
}

function runBenchmark(){
    if(benchmarkRun){
        showToast("A benchmark is already running.");
        return;
    }
    const {brain,label}=benchmarkSubject();
    benchmarkRun={
        brain,
        label,
        seeds:Benchmark.seeds(getCourseSeed()),
        options:benchmarkRoadOptions(),
        results:[],
        current:null,
    };
    setBenchmarkBusy(true);
    continueBenchmark();
}

function continueBenchmark(){
    const run=benchmarkRun;
    if(!run) return;
    if(!run.current){
        const seed=run.seeds[run.results.length];
        run.current=new BenchmarkRoad(run.brain,{...run.options,seed});
        setBenchmarkStatus(run.label+": road "+(run.results.length+1)+"/"+run.seeds.length+"…");
    }
    if(run.current.step(BENCHMARK_TICKS_PER_SLICE)){
        run.results.push(run.current.result());
        run.current=null;
    }
    if(run.results.length<run.seeds.length){
        setTimeout(continueBenchmark,0);
        return;
    }
    finishBenchmark(run);
}

function finishBenchmark(run){
    benchmarkRun=null;
    setBenchmarkBusy(false);
    const summary=Benchmark.summarize(run.results);
    const lines=Benchmark.describe(summary);
    setBenchmarkStatus(run.label+", "+summary.roads+" unseen roads\n"+lines.join("\n"));
    showToast("Benchmark: "+lines.join(" · "));
    if(typeof console!=="undefined" && console.table) console.table(run.results);
}
