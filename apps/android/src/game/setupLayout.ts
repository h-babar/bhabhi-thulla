// Use the available panel bounds after cutouts, the navigation bar and borders.
export function setupLayout(w:number,h:number){
  const wide=w>=480 || h<440;
  const margin=h<335?4:10;
  const width=Math.min(960,w-margin*2)-2;
  const height=Math.min(wide?450:760,h-margin*2)-2;
  const controlsWidth=wide?Math.min(425,Math.max(272,Math.round(width*.51)),width*.62):width;
  const previewWidth=wide?width-controlsWidth:width;
  const budget=wide?height:Math.min(365,Math.floor(height*.64));
  const pad=budget>=350?14:budget>=285?9:5;
  const gap=budget>=360?9:budget>=300?6:3;
  const unit=Math.min(1,(budget-2*pad-5*gap)/283);
  const header=Math.floor(28*unit), step=Math.floor(51*unit);
  const effects=Math.floor(65*unit),laser=Math.floor(42*unit),action=Math.floor(46*unit);
  const controlsHeight=2*pad+5*gap+header+2*step+effects+laser+action;
  const previewHeight=wide?height:height-controlsHeight;
  const size=Math.floor(Math.min(110,previewWidth*.29,(previewHeight-78)/1.95));
  return {wide,margin,width,height,controlsWidth,previewWidth,previewHeight,controlsHeight,pad,gap,header,step,effects,laser,action,size};
}
