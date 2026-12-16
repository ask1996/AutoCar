// Recording the leader, pack and traffic each tick, and validating replays.

// Top `size` cars by distance at this tick, excluding the leader (already stored
// as the frame's own x/y/angle). Tuples instead of keyed objects roughly halve
// the exported file size, which matters since the pack is recorded every tick.
function capturePack(carList,leader,size){
    if(size<=0) return [];
    return carList
        .filter(c=>c!==leader)
        .sort((a,b)=>a.y-b.y)
        .slice(0,size)
        .map(c=>[
            Math.round(c.x*10)/10,
            Math.round(c.y*10)/10,
            Math.round(c.angle*1000)/1000,
            c.damaged?1:0
        ]);
}

// Traffic cars are recorded only this far ahead of or behind the leader:
// enough to fill the view, without storing the whole endless course.
const REPLAY_TRAFFIC_RANGE=1000;

// Positions of the traffic near the leader, as [x, y] pairs rounded like
// the pack. Traffic only drives straight ahead, so no angle is needed.
function captureTraffic(trafficList,leader){
    const out=[];
    for(const car of trafficList){
        if(Math.abs(car.y-leader.y)<=REPLAY_TRAFFIC_RANGE){
            out.push([Math.round(car.x*10)/10,Math.round(car.y*10)/10]);
        }
    }
    return out;
}

function isValidPackEntry(entry){
    return Array.isArray(entry) && entry.length===4 && entry.every(v=>typeof v==="number");
}

// `pack` is optional so replays exported before multi-car recording still load.
function isValidTrafficEntry(entry){
    return Array.isArray(entry) && entry.length===2 && entry.every(v=>typeof v==="number" && Number.isFinite(v));
}

function isValidReplayFrames(frames){
    return Array.isArray(frames) && frames.length>0 && frames.every(
        f=>f && typeof f.x==="number" && typeof f.y==="number" && typeof f.angle==="number" &&
            (f.pack===undefined || (Array.isArray(f.pack) && f.pack.every(isValidPackEntry))) &&
            (f.traffic===undefined || (Array.isArray(f.traffic) && f.traffic.every(isValidTrafficEntry)))
    );
}
