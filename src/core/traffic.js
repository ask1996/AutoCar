// Endless procedural traffic.
//
// Rows of slow "Dummy" cars are spawned ahead of the leading AI car and
// removed once every AI car is well past them, so the course never ends and
// never repeats unless the same seed is used. Each row blocks between 1 and
// `maxBlocked` lanes and always leaves at least one lane free, so every row
// can be passed.
//
// Traffic cars move by themselves, so the generator measures where to put
// the next row from the actual position of the last row it spawned, not
// from a fixed coordinate.
class TrafficGenerator{
    constructor(options){
        const {
            road,
            rng=Math.random,
            firstRowY=-100,
            minGap=180,
            maxGap=280,
            maxBlocked=road.laneCount-1,
            speed=2,
            carWidth=30,
            carHeight=50,
            spawnAhead=1000,
            despawnBehind=600,
            // Distance over which the course ramps from easy to hard; 0
            // keeps a steady difficulty (and the exact roads of older
            // versions for the same seed).
            rampDistance=0,
        }=options;
        if(maxBlocked<1 || maxBlocked>road.laneCount-1){
            throw new Error("maxBlocked must leave at least one free lane");
        }
        if(!(rampDistance>=0)){
            throw new Error("rampDistance must be 0 or more");
        }
        if(minGap<carHeight || maxGap<minGap){
            throw new Error("Row gaps must be at least one car long and minGap <= maxGap");
        }
        Object.assign(this,{
            road,rng,minGap,maxGap,maxBlocked,speed,
            carWidth,carHeight,spawnAhead,despawnBehind,rampDistance,
        });
        this.cars=[];
        this.rows=0;
        // Where the next row goes, relative to the last row's car.
        this.lastRowCar=null;
        this.nextGap=0;
        this.firstRowY=firstRowY;
    }

    // Lanes to block in one row: a random count in [1, maxBlocked] of
    // distinct lanes, in ascending order.
    // With a difficulty in [0, 1] the count is 1 plus one more lane for
    // each further lane that passes a difficulty-weighted coin flip:
    // difficulty 0 always blocks one lane, 1 always blocks maxBlocked.
    static pickBlockedLanes(laneCount,maxBlocked,rng,difficulty=null){
        const count=difficulty===null
            ? randomInt(rng,1,maxBlocked)
            : TrafficGenerator.blockedCount(maxBlocked,difficulty,rng);
        const lanes=Array.from({length:laneCount},(_,i)=>i);
        return shuffled(rng,lanes).slice(0,count).sort((a,b)=>a-b);
    }

    static blockedCount(maxBlocked,difficulty,rng){
        let count=1;
        for(let lane=2;lane<=maxBlocked;lane++){
            if(rng()<difficulty) count++;
        }
        return count;
    }

    // Difficulty in [0, 1] of a row at `y`: how far it is along the ramp
    // from the first row. null when the ramp is off.
    difficultyAt(y){
        if(!this.rampDistance) return null;
        const along=(this.firstRowY-y)/this.rampDistance;
        return Math.max(0,Math.min(1,along));
    }

    // Seed for the road of a given generation. Without rotation every
    // generation drives the base seed's road; with it, generation N drives
    // "<base>#N", a different but still reproducible road each time.
    static seedFor(baseSeed,generation,rotate){
        const base=String(baseSeed).trim() || "1";
        return rotate ? base+"#"+generation : base;
    }

    nextRowY(){
        return this.lastRowCar
            ? this.lastRowCar.y-this.nextGap
            : this.firstRowY;
    }

    #spawnRow(y){
        const difficulty=this.difficultyAt(y);
        const lanes=TrafficGenerator.pickBlockedLanes(
            this.road.laneCount,this.maxBlocked,this.rng,difficulty
        );
        let rowCar=null;
        for(const lane of lanes){
            const car=new Car(
                this.road.getLaneCenter(lane),y,
                this.carWidth,this.carHeight,"Dummy",this.speed
            );
            // Start at cruising speed so the row keeps its distance to the
            // rows already on the road.
            car.speed=this.speed;
            car.lane=lane;
            car.row=this.rows;
            this.cars.push(car);
            rowCar=car;
        }
        this.rows++;
        this.lastRowCar=rowCar;
        // Harder rows also come closer together: the largest possible gap
        // shrinks towards minGap as the difficulty rises.
        const maxGap=difficulty===null
            ? this.maxGap
            : Math.round(this.maxGap-(this.maxGap-this.minGap)*difficulty);
        this.nextGap=randomInt(this.rng,this.minGap,maxGap);
    }

    // Call once per simulation step, before the traffic cars are updated.
    // leaderY: y of the furthest AI car. rearY: y of the AI car furthest
    // behind that is still driving (defaults to leaderY).
    update(leaderY,rearY=leaderY){
        while(this.nextRowY()>leaderY-this.spawnAhead){
            this.#spawnRow(this.nextRowY());
        }
        const limit=Math.max(leaderY,rearY)+this.despawnBehind;
        this.cars=this.cars.filter(car=>car.y<=limit);
        return this.cars;
    }
}
