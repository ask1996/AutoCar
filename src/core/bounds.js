// Axis-aligned bounding boxes, the cheap broad phase before exact
// polygon tests.

// Axis-aligned bounding box of a polygon or polyline.
function polygonBounds(poly){
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
    for(const p of poly){
        if(p.x<minX) minX=p.x;
        if(p.x>maxX) maxX=p.x;
        if(p.y<minY) minY=p.y;
        if(p.y>maxY) maxY=p.y;
    }
    return {minX,maxX,minY,maxY};
}

// True when two bounding boxes touch or overlap. Cheap broad-phase test:
// if the boxes are apart, the shapes inside them cannot intersect.
function boundsOverlap(a,b){
    return a.minX<=b.maxX && a.maxX>=b.minX &&
        a.minY<=b.maxY && a.maxY>=b.minY;
}
