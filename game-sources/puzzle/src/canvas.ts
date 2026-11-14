const createCanvas = (width: number, height: number, opaque=false): [Canvas, Context] => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d',{alpha:!opaque}) as Context;
    return [canvas, context];
};
