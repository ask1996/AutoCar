class Car {
    // Minimum forward movement in px that counts as progress.
    static PROGRESS_EPSILON=0.5;

    constructor(x, y, width, height,controlType,maxSpeed=3) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;

        this.speed = 0;
        this.acceleration = 0.2;
        this.maxSpeed = maxSpeed;
        this.friction = 0.05;
        this.turnRate = 0.03;
        this.angle = 0;

        this.damaged=false;

        // Stall detection: the furthest point reached (smallest y) and how
        // many frames have passed since the car last beat it.
        this.bestY=y;
        this.framesSinceProgress=0;
        this.stalled=false;
        this.retiredBy=null;

        this.useBrain=controlType=="AI";

        if(controlType!=="Dummy"){
            this.sensor=new Sensor(this);
            this.brain=new NeuralNetwork(
                [this.sensor.rayCount,6,4]
            );
        }
        this.controls = new Controls(controlType);

        // Outline and box exist from the start, so a car can be drawn or
        // hit-tested before its first update (auto-evolve spawns a new
        // generation mid-frame, right before drawing).
        this.polygon=this.#createPolygon();
        this.bounds=polygonBounds(this.polygon);
    }

    update(roadBorders,traffic) {
        if(!this.damaged){
            this.#move();
            this.#trackProgress();
            this.polygon=this.#createPolygon();
            this.bounds=polygonBounds(this.polygon);
            this.damaged=this.#assessDamage(roadBorders,traffic);
        }
        // A car that is out (crashed, stalled or timed out) no longer moves,
        // so sensing and running its network would only waste time: with
        // most of a generation crashed that was most of the work per frame.
        if(this.sensor && !this.damaged){
            this.sensor.update(roadBorders,traffic);
            if(this.useBrain){
                const offsets=this.sensor.readings.map(
                    s=>s==null?0:1-s.offset
                );
                const outputs=NeuralNetwork.feedForward(offsets,this.brain);
                this.controls.forward=outputs[0];
                this.controls.left=outputs[1];
                this.controls.right=outputs[2];
                this.controls.reverse=outputs[3];
            }
        }
    }

    // Progress means reaching further up the road than ever before, so a
    // car that parks, reverses or drives in circles stops making progress.
    #trackProgress(){
        if(this.y<this.bestY-Car.PROGRESS_EPSILON){
            this.bestY=this.y;
            this.framesSinceProgress=0;
        }else{
            this.framesSinceProgress++;
        }
    }

    // Retires a car that has not made progress for `limit` frames by
    // marking it damaged (and stalled, so callers can tell why). Without
    // this a brain that never drives forward never crashes, and the
    // generation never ends. Returns true if the car was retired now.
    checkStall(limit){
        if(this.damaged || this.framesSinceProgress<limit) return false;
        this.retire("stalled");
        return true;
    }

    // Takes a car out of the generation without a crash. `reason` is kept
    // in retiredBy ("stalled", "timeout") so stats and tests can tell why.
    retire(reason){
        this.damaged=true;
        this.retiredBy=reason;
        this.stalled=reason==="stalled";
    }

    #assessDamage(roadBorders,traffic){

        for(let i=0;i<roadBorders.length;i++){
            if(polysIntersect(this.polygon,roadBorders[i])){
                return true;
            }
        }
        for(let i=0;i<traffic.length;i++){
            const other=traffic[i];
            // Skip the exact edge test for cars whose boxes are apart.
            if(other.bounds && !boundsOverlap(this.bounds,other.bounds)){
                continue;
            }
            if(polysIntersect(this.polygon,other.polygon)){
                return true;
            }
        }
        return false;
    }

    // The four corners of the car's rectangle, rotated by its angle.
    // Each corner sits `rad` from the centre at angle +/- alpha from the
    // car's heading (front corners) or from the opposite heading (back).
    #createPolygon(){
        const rad=Math.hypot(this.width,this.height)/2;
        const alpha=Math.atan2(this.width,this.height);
        const cornerAngles=[
            this.angle-alpha,
            this.angle+alpha,
            Math.PI+this.angle-alpha,
            Math.PI+this.angle+alpha,
        ];
        return cornerAngles.map(a=>({
            x:this.x-Math.sin(a)*rad,
            y:this.y-Math.cos(a)*rad,
        }));
    }

    #move(){
        if (this.controls.forward) {
            this.speed += this.acceleration;
        }
        if (this.controls.reverse) {

            this.speed -= this.acceleration;
        }

        if (this.speed > this.maxSpeed) {
            this.speed = this.maxSpeed;
        }

        if (this.speed < -this.maxSpeed / 2) {
            this.speed = -this.maxSpeed / 2;
        }

        if (this.speed > 0) {
            this.speed -= this.friction;
        }

        if (this.speed < 0) {
            this.speed += this.friction;
        }

        if (Math.abs(this.speed) < this.friction) {
            this.speed = 0;
        }

        if (this.speed != 0) {
            const flip = this.speed > 0 ? 1 : -1;

            if (this.controls.left) {
                this.angle += this.turnRate*flip;
            }

            if (this.controls.right) {
                this.angle -= this.turnRate*flip;
            }
        }
        this.x -= Math.sin(this.angle) * this.speed;
        this.y -= Math.cos(this.angle) * this.speed;
   
    }

    draw(ctx,color,drawSensor=false) {
        ctx.fillStyle=this.damaged?"gray":color;
        ctx.beginPath();
        ctx.moveTo(this.polygon[0].x,this.polygon[0].y);
        for(let i=1;i<this.polygon.length;i++){
            ctx.lineTo(this.polygon[i].x,this.polygon[i].y);
        }
        ctx.fill();
        if(this.sensor && drawSensor){
            this.sensor.draw(ctx);
        }
    }
}
