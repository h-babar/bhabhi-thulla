import test from "node:test";
import assert from "node:assert/strict";
import {setupLayout} from "../src/game/setupLayout.ts";
for(const [w,h] of [[480,240],[530,260],[568,280],[610,320],[640,360],[740,360],[830,384],[915,412],[1024,600],[1280,800],[360,640],[390,844]]){
 test("setup fits available area "+w+" × "+h,()=>{
  const x=setupLayout(w,h);
  assert.ok(x.height+2+x.margin*2<=h && x.width+2+x.margin*2<=w);
  assert.ok(x.controlsHeight<=x.height);
  assert.ok(x.size>30 && x.size*1.95+78<=x.previewHeight);
  assert.ok(x.wide?x.previewWidth+x.controlsWidth<=x.width:x.previewHeight+x.controlsHeight<=x.height);
  assert.ok(x.effects>=45 && x.action>=32);
 });
}
