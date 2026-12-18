import { Wordmark } from "@/components/site/wordmark";
import { OpeningDirector } from "@/components/motion/opening-director";

/**
 * The curtain. Present in the markup of the home page, but hidden by CSS unless the head script decided this
 * is the first full-tier visit of the session (html[data-opening="play"]). Its resting state is the first frame
 * of the sequence: monogram invisible, hairline collapsed.
 */
export function Opening() {
  return (
    <>
      <div className="opening" aria-hidden="true" data-opening-cover="">
        <div className="flex flex-col items-center">
          <div data-opening-mark="" style={{ opacity: 0 }}>
            <Wordmark className="w-[min(76vw,25rem)] text-ivory" title="" />
          </div>
          <span
            data-opening-line=""
            className="mt-8 block h-px w-[min(58vw,17rem)] bg-champagne"
            style={{ transform: "scaleX(0)", transformOrigin: "center" }}
          />
        </div>
      </div>
      <OpeningDirector />
    </>
  );
}
