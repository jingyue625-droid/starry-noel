import {test} from 'node:test';
import assert from 'node:assert/strict';
import {circleMeter,createOpening} from '../src/circles.js';
for(const sign of [-1,1])for(const device of ['camera','pointer']){
  test(device+' three circles, direction '+sign,()=>{
    const track=circleMeter();
    for(let n=0;n<3;n++){
      for(let i=0;i<=36;i++){
        const a=sign*i*Math.PI/18;
        let p=track.push(.37+.14*Math.cos(a),.61+.133*Math.sin(a),50*i+3200*n,device);
        if(i===36){
          assert.ok(p>=(n+1)*.30&&p<=(n+1)*.37);
          if(n===2)assert.equal(p,1);
          assert.equal(track.direction,sign);
        }
      }
      track.release();
    }
  })
}
test('jitter, linear swipes and gaps do not grow the tree',()=>{
  const track=circleMeter();
  for(let i=0;i<400;i++)assert.equal(track.push(.5+.006*Math.sin(i),.45+.006*Math.cos(i),i*48,'camera'),0);
  for(let i=0;i<300;i++)assert.equal(track.push(.5+.25*Math.sin(i*.25),.45,20000+i*48,'camera'),0);
});
test('tracing stops growth, demo resumes, star precedes fireworks and greeting exactly once',()=>{
  const opening=createOpening(),state={star:0,growth:0};
  for(let i=0;i<=40;i++)opening.trace(.14*Math.cos(i*.157),.14*Math.sin(i*.157),50*i,'pointer');
  const target=opening.target;
  assert.ok(target>.30&&target<.38);
  for(let i=0;i<250;i++)opening.tick(state,1/60);
  assert.ok(Math.abs(state.growth-target)<.0001);assert.equal(state.star,0);
  opening.toggle();
  const events=[];
  for(let i=0;i<800;i++){
    let {burst,show}=opening.tick(state,1/60);
    if(state.star>0)assert.equal(state.growth,1);
    if(burst){assert.equal(state.star,1);events.push('fireworks')}
    if(show)events.push('greeting');
  }
  assert.deepEqual(events,['fireworks','greeting']);
  opening.reset();assert.equal(opening.target,0);assert.equal(opening.automatic,false);
})
