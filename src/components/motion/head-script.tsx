/**
 * Runs before first paint. Decides the motion tier once and whether this visit gets the opening curtain,
 * and writes both onto <html>, so CSS and the first client render agree without a flash.
 *
 * lite:  4 cores or fewer, 4 GB or less, reduced motion, touch-first or no hover, or Save-Data.
 * play:  full tier, the home page, and the first visit of this browser session.
 */
const SCRIPT = `(function(d){try{
var n=navigator,w=window,mm=function(q){return !!(w.matchMedia&&w.matchMedia(q).matches)};
var c=n.connection;
var low=(n.hardwareConcurrency&&n.hardwareConcurrency<=4)||(n.deviceMemory&&n.deviceMemory<=4)||mm('(prefers-reduced-motion: reduce)')||mm('(pointer: coarse)')||!mm('(hover: hover)')||(c&&c.saveData);
var r=d.documentElement;
r.dataset.tier=low?'lite':'full';
if(!low&&location.pathname==='/'&&!sessionStorage.getItem('kj-opening'))r.dataset.opening='play';
}catch(e){document.documentElement.dataset.tier='lite'}})(document);`;

export function MotionHeadScript() {
  return <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}
