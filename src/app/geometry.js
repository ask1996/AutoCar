// Car outlines and point-in-polygon tests used by the replay.

function polygonAt(x,y,angle,width,height){
    const points=[];
    const rad=Math.hypot(width,height)/2;
    const alpha=Math.atan2(width,height);
    points.push({x:x-Math.sin(angle-alpha)*rad,y:y-Math.cos(angle-alpha)*rad});
    points.push({x:x-Math.sin(angle+alpha)*rad,y:y-Math.cos(angle+alpha)*rad});
    points.push({x:x-Math.sin(Math.PI+angle-alpha)*rad,y:y-Math.cos(Math.PI+angle-alpha)*rad});
    points.push({x:x-Math.sin(Math.PI+angle+alpha)*rad,y:y-Math.cos(Math.PI+angle+alpha)*rad});
    return points;
}

function drawPolygon(ctx,poly){
    ctx.beginPath();
    ctx.moveTo(poly[0].x,poly[0].y);
    for(let i=1;i<poly.length;i++){
        ctx.lineTo(poly[i].x,poly[i].y);
    }
    ctx.fill();
}

function pointInPolygon(pt,poly){
    let inside=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
        const a=poly[i],b=poly[j];
        if((a.y>pt.y)!==(b.y>pt.y) &&
            pt.x<(b.x-a.x)*(pt.y-a.y)/(b.y-a.y)+a.x){
            inside=!inside;
        }
    }
    return inside;
}
