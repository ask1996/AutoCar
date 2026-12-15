
function lerp(A,B,t){
    return A+(B-A)*t;
}

// Where segment AB crosses segment CD, or null if they do not touch.
// `offset` is how far along AB the crossing is (0 at A, 1 at B), which the
// sensor uses as the distance reading.
function getIntersection(A,B,C,D){
    const tTop=(D.x-C.x)*(A.y-C.y)-(D.y-C.y)*(A.x-C.x);
    const uTop=(C.y-A.y)*(A.x-B.x)-(C.x-A.x)*(A.y-B.y);
    const bottom=(D.y-C.y)*(B.x-A.x)-(D.x-C.x)*(B.y-A.y);

    // bottom is 0 when the segments are parallel.
    if(bottom!=0){

        const t=tTop/bottom;
        const u=uTop/bottom;

        if(t>=0 && t<=1 && u>=0 && u<=1){

            return {
                x:lerp(A.x,B.x,t),
                y:lerp(A.y,B.y,t),
                offset:t
            };
        }
    }

    return null;
}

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

function polysIntersect(poly1,poly2){
    for(let i=0;i<poly1.length;i++){
        for(let j=0;j<poly2.length;j++){
            const touch=getIntersection(
                poly1[i],
                poly1[(i+1)%poly1.length],
                poly2[j],
                poly2[(j+1)%poly2.length]
            );
            if(touch){
                return true;
            }
        }
    }

    return false;
}


// Colour for a weight, bias or activation in [-1, 1]: yellow for positive,
// blue for negative, more opaque the larger the magnitude.
function getRGBA(value){
    const alpha=Math.abs(value);
    const R=value<0?0:255;
    const G=R;
    const B=value>0?0:255;
    return `rgba(${R},${G},${B},${alpha})`;
}
