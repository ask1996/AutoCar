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
        }=options;
        if(maxBlocked<1 || maxBlocked>road.laneCount-1){
            throw new Error("maxBlocked must leave at least one free lane");
        }
        if(minGap<carHeight || maxGap<minGap){
            throw new Error("Row gaps must be at least one car long and minGap <= maxGap");
        }
        Object.assign(this,{
            road,rng,minGap,maxGap,maxBlocked,speed,
            carWidth,carHeight,spawnAhead,despawnBehind,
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
    static pickBlockedLanes(laneCount,maxBlocked,rng){
        const count=randomInt(rng,1,maxBlocked);
        const lanes=Array.from({length:laneCount},(_,i)=>i);
        return shuffled(rng,lanes).slice(0,count).sort((a,b)=>a-b);
    }

    nextRowY(){
        return this.lastRowCar
            ? this.lastRowCar.y-this.nextGap
            : this.firstRowY;
    }

    #spawnRow(y){
        const lanes=TrafficGenerator.pickBlockedLanes(
            this.road.laneCount,this.maxBlocked,this.rng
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
        this.nextGap=randomInt(this.rng,this.minGap,this.maxGap);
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
