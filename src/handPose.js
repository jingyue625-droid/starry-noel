// Convert MediaPipe coordinates to a mirrored, normalized cursor plane.
// Gesture thresholds are ratios of the hand itself, measured in image pixels.
const clamp = v => Math.max(0, Math.min(1, v));
const tips = [8, 12, 16, 20];
const palmIndices = [0, 5, 9, 13, 17];

function palm(points) {
  let x = 0, y = 0;
  for (const i of palmIndices) { x += points[i].x; y += points[i].y; }
  return {x:x/5, y:y/5};
}

// Use joint distances in the hand model's local 3D space. Unlike a 2D
// silhouette, they stay stable when a fist turns edge-on or toward the lens.
function foldedHand(points,held) {
  const d=(i,j)=>{
    const a=points[i],b=points[j];
    return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
  };
  const span=(d(0,9)+d(5,17))*.5;
  if(!(span>0))return false;
  const folded=tips.map(i=>{
    const length=d(i-3,i-2)+d(i-2,i-1)+d(i-1,i);
    const bend=d(i,i-3)/length;
    return (bend<(held ? .83 : .76)||d(i,0)<d(i-2,0)-.06*span)
      && d(i,0)<d(i-3,0)+(held ? .45 : .36)*span;
  });
  // An extended index is still aiming or pinching, even if the other
  // three fingers close. The thumb may rest outside a closed hand.
  return folded[0]&&folded.filter(Boolean).length>=3 &&
    d(8,0)<d(12,0)+.42*span && tips.every(i=>d(i,0)<d(i-3,0)+.61*span);
}

// The plane through wrist and outer knuckles can be level even when the
// fingers point straight at the lens and look very short in the image.
function levelPalm(world){
  if(world?.length!==21)return false;
  const [w,a,b]=[world[0],world[5],world[17]];
  const ax=a.x-w.x,ay=a.y-w.y,az=a.z-w.z;
  const bx=b.x-w.x,by=b.y-w.y,bz=b.z-w.z;
  const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
  return Math.abs(ny)>.73*Math.hypot(nx,ny,nz);
}

function classify(landmarks, prev, aspect, world) {
  const dist = (a,b) => Math.hypot((a.x-b.x)*aspect,a.y-b.y);
  const d = (i,j) => dist(landmarks[i],landmarks[j]);
  const size = Math.max(0.01, (d(5,17) + d(0,9)) * 0.5);
  const center = palm(landmarks);
  // A finger should be both straight and pointing out of the palm. Using
  // local lengths allows pointing sideways or diagonally while drawing.
  const extended = tips.map(i => {
    const arc = d(i-3,i-2) + d(i-2,i-1) + d(i-1,i);
    return d(i,i-3) > 0.79*arc &&
      d(i,0) > d(i-2,0) + size * (prev?.open ? 0.055 : 0.10) &&
      dist(landmarks[i],center) > size * 0.72;
  });
  const out = extended.filter(Boolean).length;
  const curled = tips.filter(i => d(i,0) < d(i-2,0) + size * 0.04 ||
    dist(landmarks[i],center) < size * 0.65).length;
  // A precision grip with the other three fingers folded can look like a
  // fist. In that grip the joined tips still protrude well past the knuckles.
  const grip = d(4,8) < size*(prev?.pinch ? 0.47 : 0.32) &&
    d(8,0) > d(12,0) + size*0.22 && dist(landmarks[8],center) > 0.73*size;
  const compact = !out && !grip && curled >= 3 && d(4,0) < 1.55*size;
  const folded = world?.length===21 && foldedHand(world,prev?.fist);
  const fist = compact || (folded && out<=1 && (!grip || d(8,0)<d(5,0)+.22*size));
  // Pinch has a separate release threshold so the held moon doesn't jump.
  const pinch = !fist && d(4,8)/size < (prev?.pinch ? 0.47 : 0.32);
  const open = !fist && !pinch && out >= 3 && extended[0] && d(8,0) > 1.12*size;
  const point = !fist && !pinch && out === 1 && extended[0];
  return {x:landmarks[8].x,y:landmarks[8].y,px:center.x,py:center.y,
    pinch,open,fist,point,landmarks,size,aspect,level:levelPalm(world)&&!folded};
}

function isHeart(hands, aspect, held) {
  if (hands.length !== 2) return false;
  const [a,b] = hands[0].px < hands[1].px ? hands : [hands[1],hands[0]];
  const left = a.landmarks, right = b.landmarks;
  const s = (a.size+b.size)/2;
  const d = (p,q) => Math.hypot((p.x-q.x)*aspect,p.y-q.y)/s;
  // Two thumbs meet below two inward-facing index fingers. The distance
  // between those joins distinguishes a heart from a two-hand pinch.
  if ((b.px-a.px)*aspect < 0.85*s || Math.abs(a.py-b.py) > 1.1*s ||
      d(left[4],right[4]) > (held ? 1.03 : 0.76) ||
      d(left[8],right[8]) > (held ? 1.05 : 0.82)) return false;
  const top = (left[8].y+right[8].y)/2;
  const bottom = (left[4].y+right[4].y)/2;
  return bottom-top > s*0.44 && bottom-top < s*2.7 &&
    (left[8].x-a.px)*aspect > 0.19*s && (b.px-right[8].x)*aspect > 0.19*s &&
    (left[4].x-a.px)*aspect > 0.08*s && (b.px-right[4].x)*aspect > 0.08*s;
}

export function createTracker() {
  let previous = [], last = -Infinity, heartStart = null, heart = false;
  return (raw, now, aspect=4/3, worlds=[]) => {
    const elapsed = now-last;
    if (elapsed > 220 || elapsed < 0) {
      previous = []; heart = false; heartStart = null;
    }
    last = now;
    const items = raw.slice(0,2).map((hand,index) => {
      if(hand?.length!==21)return null;
      const points = hand.map(p => ({x:1-p.x,y:p.y,z:p.z || 0}));
      return {points, p:palm(points),world:worlds[index]};
    }).filter(Boolean);
    // Respect previous hand order even if the detector's confidence switches.
    const distance = (prev,it) => Math.hypot((prev.px-it.p.x)*aspect,prev.py-it.p.y);
    if (previous.length && items.length === 2) {
      const cost = i => distance(previous[0],items[i]) +
        (previous[1] ? distance(previous[1],items[1-i]) : 0);
      if (cost(0) > cost(1)) items.reverse();
    }
    const hands = items.map(({points,p,world},i) => {
      let prev = previous[i];
      if (items.length === 1 && previous.length === 2 &&
          distance(previous[1],items[0]) < distance(prev,items[0])) prev = previous[1];
      if (prev && Math.hypot((prev.px-p.x)*aspect,prev.py-p.y) > 0.4) prev = null;
      const smooth = points.map((v,j) => {
        const old = prev?.landmarks[j];
        if (!old) return {x:clamp(v.x),y:clamp(v.y),z:v.z};
        // Suppress stationary jitter while preserving rapid waving movements.
        const delta = Math.hypot((v.x-old.x)*aspect,v.y-old.y);
        const alpha = 1 - Math.exp(-Math.max(12,elapsed)*(1+delta*30)/100);
        return {x:clamp(old.x + (v.x-old.x)*alpha),
          y:clamp(old.y + (v.y-old.y)*alpha),z:old.z+(v.z-old.z)*alpha};
      });
      return classify(smooth,prev,aspect,world);
    });
    previous = hands;
    if (isHeart(hands,aspect,heart)) {
      heartStart ??= now;
      heart = now-heartStart >= 135;
    } else {
      heartStart = null; heart = false;
    }
    const spread = !heart && hands.length === 2 && hands.every(h=>h.open) ?
      Math.hypot(hands[0].px-hands[1].px,hands[0].py-hands[1].py) : 0;
    return {hands,meta:{spread,heart}};
  };
}
