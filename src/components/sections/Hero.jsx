/**
 * <Hero /> — WOVENHAAT editorial hero section.
 *
 * Features:
 *  - Full-screen height (100svh, min 520px)
 *  - Background video (with poster fallback) at full opacity — no darkening layer,
 *    so the footage keeps its original colours
 *  - Fine film-grain texture overlay
 *  - Magazine-style absolute-positioned content layout
 *  - Responsive breakpoints matching WOVENHAAT (1000px, 700px, 420px)
 *  - Reduced motion support (hides video, disables transitions)
 *
 * Uses target project's unsplash utility for images/video.
 */
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useReducedMotion } from "../../hooks/useReducedMotion.js";
import { ROUTES } from "../../constants/routes.js";

// H.264 3844×2160, 14.55 s — served from public/ (desktop)
const HERO_VIDEO_DESKTOP = "/hero-handwoven-08.mp4";
// H.264 1080×1920, 14 s — served from public/ (mobile portrait)
const HERO_VIDEO_MOBILE = "/hero-handwoven-mobile.mp4";
const MOBILE_HERO_QUERY = "(max-width: 767px)";

export default function Hero() {
  const videoRef = useRef(null);
  const reduced = useReducedMotion();
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia(MOBILE_HERO_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const mq = window.matchMedia(MOBILE_HERO_QUERY);
    const onChange = (event) => setIsMobile(event.matches);
    setIsMobile(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const heroVideo = isMobile ? HERO_VIDEO_MOBILE : HERO_VIDEO_DESKTOP;

  // Play background video on all screens (matching WOVENHAAT)
  // On reduced motion, never play video
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;

    const playVideo = () => {
      if (!reduced) {
        video.play().catch(() => {
          // autoplay blocked — first frame stays visible
        });
      }
    };

    playVideo();
    return () => {
      video.pause();
    };
  }, [reduced, heroVideo]);

  return (
    <section className="hero" aria-label="Featured collection">
      {/* Background video */}
      <video
        key={heroVideo}
        className="hero__video"
        ref={videoRef}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        aria-hidden="true"
      >
        <source src={heroVideo} type="video/mp4" />
      </video>

      {/* Fine texture overlay */}
      <div className="hero__grain" aria-hidden="true" />

      <div className="hero__content">
        {/* No visible headline any more, but the page still needs its h1 for
            screen readers and search results. */}
        <h1 className="visually-hidden">WovenHaat — handwoven rugs, cushions and throws</h1>

        {/* Collection signature */}
        <div className="hero__signature">
          <span>A COLLECTION BY</span>
          <p>WovenHaat Studio</p>
        </div>

        {/* Hero buttons */}
        <div className="hero__actions">
          <Link className="hero__button hero__button--primary" to={ROUTES.collections}>
            SHOP THE COLLECTION
          </Link>

          <Link className="hero__lookbook" to={ROUTES.lookbook}>
            VIEW LOOKBOOK <span aria-hidden="true">→</span>
          </Link>
        </div>

        {/* Bottom labels */}
        <div className="hero__bottom-left">
          COLLECTION 12
        </div>

        <div className="hero__copyright">
          © {new Date().getFullYear()}
        </div>
      </div>
    </section>
  );
}