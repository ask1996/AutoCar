// Colour for a weight, bias or activation in [-1, 1]: yellow for positive,
// blue for negative, more opaque the larger the magnitude.
function getRGBA(value){
    const alpha=Math.abs(value);
    const R=value<0?0:255;
    const G=R;
    const B=value>0?0:255;
    return `rgba(${R},${G},${B},${alpha})`;
}
