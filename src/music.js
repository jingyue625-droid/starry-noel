// Jingle Bells in C, with a gently swung eighth-note pulse.
const beat=60/134;
const score=[
  // Chorus. Entries are MIDI notes on quarter beats, with 0 for a rest.
  [76,76,76,0], [76,76,76,0], [76,79,72,74], [76,0,0,0],
  [77,77,77,77], [77,76,76,[76,76]], [74,74,76,74], [79,0,0,0],
  [76,76,76,0], [76,76,76,0], [76,79,72,74], [76,0,0,0],
  [77,77,77,77], [77,76,76,[76,76]], [79,79,77,74], [72,0,0,0],
  // Verse
  [67,76,74,72], [67,0,0,0], [67,76,74,72], [67,0,0,0],
  [69,77,76,74], [71,0,0,0], [79,79,77,74], [76,0,0,0],
  [67,76,74,72], [67,0,0,0], [67,76,74,72], [67,0,0,0],
  [69,77,76,74], [79,79,79,79], [81,79,77,74], [72,0,0,0]
];
const chords={
  C:[36,43,60,64,67], F:[41,48,60,65,69], G:[43,38,59,62,67],
  D:[38,45,60,62,66], A:[45,40,60,64,69], G7:[43,38,59,62,65]
};
const harmony=('C C C C F C D G C C C C F C G7 C '+
  'C C C C F G G7 C C A C C F G G7 C').split(' ');
// A higher bell answers the held notes at the ends of phrases.
const answers={3:[79,81,79],7:[74,77,79],11:[79,84,79],15:[79,76,72],
  17:[72,76,79],19:[76,74,72],21:[74,77,79],23:[79,76,72],
  25:[69,72,76],27:[79,76,72],31:[72,74,76]};
let ctx,bus,timer,next,step=0,shaker;

// Each partial has its own short decay so adjacent notes stay distinct.
function tone(midi,t,level,length,partials,attack=.009){
  const hz=440*2**((midi-69)/12);
  for(const [ratio,volume,decay] of partials){
    const voice=ctx.createOscillator(),amp=ctx.createGain();
    voice.frequency.value=hz*ratio;
    voice.connect(amp);amp.connect(bus);
    const end=t+length*decay;
    amp.gain.setValueAtTime(0,t);
    amp.gain.linearRampToValueAtTime(level*volume,t+attack);
    amp.gain.exponentialRampToValueAtTime(.00005,end);
    voice.start(t);voice.stop(end+.01);
  }
}
const bell=[[1,1,1],[2.001,.32,.65],[3.98,.095,.31],[5.45,.045,.16]];
const string=[[1,1,1],[2,.42,.8],[3,.16,.5]];
function ring(t,level){
  // Short, high-passed noise with a cluster of slightly detuned metal bells.
  if(!shaker){
    const rate=ctx.sampleRate;
    shaker=ctx.createBuffer(1,Math.floor(rate*.22),rate);
    const data=shaker.getChannelData(0);
    let last=0;
    for(let i=0;i<data.length;i++){
      const x=i/rate,n=Math.random()-.5;
      const metal=Math.sin(x*18740)+Math.sin(x*19150)+Math.sin(x*24170)+Math.sin(x*26930);
      data[i]=((n-last)*.46+metal*.13)*Math.min(1,x*280)*Math.exp(-x*28);
      last=n;
    }
  }
  const source=ctx.createBufferSource(),amp=ctx.createGain();
  source.buffer=shaker;source.playbackRate.value=.96+Math.random()*.08;
  source.connect(amp);amp.gain.value=level; amp.connect(bus);source.start(t);
}
function playBeat(index,t){
  const bar=Math.floor(index/4),q=index%4,lead=score[bar][q];
  const chord=chords[harmony[bar]],off=t+beat*.54;
  const verse=bar>=16;
  if(lead){
    const tune=Array.isArray(lead)?lead:[lead];
    const held=q<3&&!score[bar][q+1];
    tune.forEach((m,i)=>{
      const time=i?off:t;
      tone(m,time,i ? .067 : q===0 ? .108 : .094,held?1.72:.98,bell);
      tone(m-12,time,.040,held?1.1:.57,string);
    });
  }
  if(answers[bar]&&q>0)tone(answers[bar][q-1],q===3?t:off,.043,.86,bell);
  if(q%2===0){
    tone(chord[q/2],t,.099,.82,string,.016);
  }else{
    chord.slice(2).forEach((m,i)=>tone(m,t+i*.011,verse ? .029 : .034,.32,string));
    if(q===3&&bar%4===3)tone(55,off,.06,.35,string);
  }
  ring(t,q%2 ? .062 : .038);
  if(!verse||q%2)ring(off,.026);
}
// Schedule against the audio clock so a busy render frame doesn't shift the beat.
function schedule(){
  if(document.hidden)return;
  if(next<ctx.currentTime)next=ctx.currentTime+.018;
  while(next<ctx.currentTime+.19){
    playBeat(step,next);
    step=(step+1)%(score.length*4);
    next+=beat;
  }
}
export async function toggleMusic(){
  if(timer){
    clearInterval(timer);timer=null;
    const old=bus;
    old.gain.setTargetAtTime(0,ctx.currentTime,.04);
    setTimeout(()=>old.disconnect(),300);
    return false;
  }
  ctx??=new AudioContext();
  await ctx.resume();
  if(timer)return true;
  bus=ctx.createGain();bus.gain.value=.68;bus.connect(ctx.destination);
  // A quiet single reflection gives the bells a little air.
  const echo=ctx.createDelay(),wet=ctx.createGain();
  echo.delayTime.value=beat*.75;wet.gain.value=.095;
  bus.connect(echo);echo.connect(wet);wet.connect(ctx.destination);
  step=0;next=ctx.currentTime+.025;
  schedule();timer=setInterval(schedule,60);
  return true;
}
export function chime(){
  if(timer)[84,88,91,96].forEach((n,i)=>tone(n,ctx.currentTime+i*.085,.047,1.44,bell));
}
