// Builds the traffic for the classic and endless courses.

// [lane, y] of each traffic car. They all drive straight ahead at speed 2.
const TRAFFIC_LAYOUT=[
    [1,-100],
    [0,-300],[2,-300],
    [0,-500],[1,-500],
    [2,-700],[0,-700],
    [1,-900],[2,-900],
    [2,-1100],[1,-1100],
    [2,-1300],[0,-1300],
];
function buildClassicTraffic(){
    return TRAFFIC_LAYOUT.map(
        ([lane,y])=>new Car(road.getLaneCenter(lane),y,CAR_WIDTH,CAR_HEIGHT,"Dummy",2)
    );
}
function getCourse(){
    const el=document.getElementById("course");
    return el && el.value==="endless" ? "endless" : "classic";
}

function isCourseRotated(){
    const el=document.getElementById("courseRotate");
    return !!(el && el.checked);
}

function isCourseRamped(){
    const el=document.getElementById("courseRamp");
    return !!(el && el.checked);
}

function getCourseSeed(){
    const el=document.getElementById("courseSeed");
    const seed=el ? el.value.trim() : "";
    return seed || "1";
}

// Generator for the endless course, or null on the classic course.
let trafficGenerator=null;

// Fresh traffic for a new generation. Every generation on the endless
// course gets the same road for the same seed, so generations are compared
// fairly; change the seed for a new road.
function buildTraffic(){
    if(getCourse()==="endless"){
        trafficGenerator=new TrafficGenerator({
            road,
            rng:createRng(TrafficGenerator.seedFor(
                getCourseSeed(),genStats.generation+1,isCourseRotated()
            )),
            firstRowY:START_Y-200,
            carWidth:CAR_WIDTH,
            carHeight:CAR_HEIGHT,
            rampDistance:isCourseRamped()?COURSE_RAMP_DISTANCE:0,
        });
        return trafficGenerator.update(START_Y);
    }
    trafficGenerator=null;
    return buildClassicTraffic();
}
