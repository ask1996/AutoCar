// Frames and simulation steps per second over a sliding time window.
// Fast-forward runs several steps per frame, so steps/s is what tells you
// how quickly training actually goes; frames/s tells you whether the page
// is keeping up.
class PerfMeter{
    constructor(windowMs=1000){
        if(!(windowMs>0)) throw new Error("windowMs must be positive");
        this.windowMs=windowMs;
        this.samples=[];
    }

    // Call once per animation frame with its timestamp (ms) and the number
    // of simulation steps that frame ran.
    tick(time,steps=1){
        if(!Number.isFinite(time)) return;
        const last=this.samples[this.samples.length-1];
        // Timestamps going backwards mean a new clock (tab restored,
        // tests): start over rather than report nonsense.
        if(last && time<last.time) this.samples=[];
        this.samples.push({time,steps:Math.max(0,steps|0)});
        const cutoff=time-this.windowMs;
        while(this.samples.length>2 && this.samples[0].time<cutoff){
            this.samples.shift();
        }
    }

    #span(){
        if(this.samples.length<2) return 0;
        return this.samples[this.samples.length-1].time-this.samples[0].time;
    }

    // Frames per second, 0 until two frames have been seen.
    get fps(){
        const span=this.#span();
        return span>0 ? (this.samples.length-1)*1000/span : 0;
    }

    // Simulation steps per second. The first sample only marks the start of
    // the window, so its steps are not counted.
    get stepsPerSecond(){
        const span=this.#span();
        if(span<=0) return 0;
        let steps=0;
        for(let i=1;i<this.samples.length;i++) steps+=this.samples[i].steps;
        return steps*1000/span;
    }

    reset(){
        this.samples=[];
    }
}
