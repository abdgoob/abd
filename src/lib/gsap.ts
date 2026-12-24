import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

let registered = false;

export function getGsap() {
  if (typeof window !== "undefined" && !registered) {
    gsap.registerPlugin(ScrollTrigger);
    // Mobile address-bar show/hide resizes the viewport height on every scroll direction
    // change; re-measuring every trigger then causes a visible hitch. Real resizes (width,
    // orientation) still refresh.
    ScrollTrigger.config({ ignoreMobileResize: true });
    registered = true;
  }

  return { gsap, ScrollTrigger };
}
