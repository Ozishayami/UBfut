/**
 * Opening animation: a kick-off seen from above, then the pitch parts to show the app.
 * Change the words here; timing and drawing are under "Opening animation" in globals.css.
 */
const WORDS = { name: "UBfut", line: "University of Benin" };

// Runs before first paint. Without it (no JavaScript, reduced motion, or already
// played in this tab) the overlay stays hidden and the page shows straight away.
const SCRIPT = `(function(){try{
if(matchMedia("(prefers-reduced-motion: reduce)").matches||sessionStorage.getItem("intro"))return;
sessionStorage.setItem("intro","1");
var h=document.documentElement,done=function(){h.removeAttribute("data-intro");removeEventListener("click",done);removeEventListener("keydown",done)};
h.setAttribute("data-intro","");
addEventListener("click",done);addEventListener("keydown",done);
setTimeout(done,2500);
}catch(e){}})()`;

export function Intro() {
  return (
    <>
      <div className="intro" aria-hidden="true">
        <i className="intro-half" />
        <i className="intro-half" />
        <div className="intro-art">
          <svg viewBox="-100 -100 200 200">
            <circle r="96" pathLength="1" transform="rotate(-90)" />
          </svg>
          <i className="intro-line" />
          <i className="intro-ball" />
          <b>{WORDS.name}</b>
          <span>{WORDS.line}</span>
        </div>
      </div>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
    </>
  );
}
