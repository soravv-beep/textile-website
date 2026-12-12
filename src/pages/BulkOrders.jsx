/**
 * Custom & Bulk Orders (Dev 1) — trade landing page + RFQ.
 *
 * Art direction: a printed mill catalogue / swatch book. Espresso hero with a
 * framed print collage and a selvedge edge, then ruled editorial sections on
 * champagne, a surface paper spec band with a punched shade card, a hairline
 * timeline, the form beside a sticky brief, receipt-style proof and a crimson
 * close. Hairlines and space carry the structure; boxes are rare on purpose.
 *
 * Sections
 *   1. Hero: 6/6 grid, framed collage with captions, quiet 48h plate.
 *   2. Who we work with: sticky heading + ruled four-row list.
 *   3. What you can customise: 2x3 spec table + punched shade card.
 *   4. How it works: hairline timeline, square nodes, scroll fill.
 *   5. RFQ: sticky brief column + form sheet.
 *   6. Proof: plain wordmarks, pull quotes, one certification line.
 *   7. Mini FAQ: ruled <details> rows.
 *   8. Closing band in velvet crimson with selvedge edge.
 *
 * The form is the only interactive piece with state; the timeline observes
 * scroll with a throttle and respects prefers-reduced-motion.
 */
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import PageMeta from "../components/PageMeta.jsx";
import BulkEnquiryForm from "../components/bulk/BulkEnquiryForm.jsx";
import Button from "../components/ui/Button.jsx";
import Container from "../components/ui/Container.jsx";
import { CONTACT, ROUTES } from "../constants/routes.js";

const CATALOGUE = "/wovenhaat-trade-catalogue.pdf";

const TRUST = ["MOQ from 50 pieces", "Private label", "Ships worldwide"];

const AUDIENCES = [
  {
    title: "Retailers",
    benefit: "Carton-ready labelling and shelf pricing, season after season."
  },
  {
    title: "Interior designers",
    benefit: "Made-to-millimetre sizes with DMC-matched colourways."
  },
  {
    title: "Hotels & hospitality",
    benefit: "Contract-grade weaves, stain finishes and repeatable dye lots."
  },
  {
    title: "Online brands",
    benefit: "Private label, drop-ready packaging and reorder spec sheets."
  }
];

const CUSTOMISE = [
  {
    icon: "ruler",
    title: "Size",
    body: "Any dimension to the centimetre — runners, bespoke rugs, oversized floor cushions."
  },
  {
    icon: "thread",
    title: "Colour",
    body: "Thread-code matching to DMC or Pantone, or a physical swatch sent to the studio."
  },
  {
    icon: "leaf",
    title: "Material",
    body: "Wool, cotton, jute, chenille, linen and silk blends, chosen for the way the piece is used."
  },
  {
    icon: "pattern",
    title: "Pattern",
    body: "Reinterpret an archive weave, scale a motif or develop a new graph from your artwork."
  },
  {
    icon: "box",
    title: "Packaging & labels",
    body: "Tissue, belly bands, carton markings and barcodes — retail-floor ready on arrival."
  },
  {
    icon: "tag",
    title: "Private label",
    body: "Your woven label, care tag and brand story, with the spec sheet kept for reorders."
  }
];

/**
 * Brand palette shown in the shade card, with matching DMC references.
 * These hexes are material samples (thread colours quoted to the dye house),
 * not UI colours — the interface itself only uses theme tokens.
 */
const SWATCHES = [
  { name: "Burnt Orange", hex: "#C8421F", code: "DMC 3778" },
  { name: "Tan", hex: "#C08F4A", code: "DMC 436" },
  { name: "Light Coral", hex: "#EE8F80", code: "DMC 352" },
  { name: "Beaver Gray", hex: "#3F3A38", code: "DMC 844" },
  { name: "Mocha", hex: "#F0EBE3", code: "DMC 3866" },
  { name: "Champagne", hex: "#D7CBB6", code: "DMC 739" },
  { name: "Turquoise", hex: "#5C9FAE", code: "DMC 597" },
  { name: "Indigo", hex: "#2E4057", code: "DMC 336" }
];

const FLOW = [
  {
    title: "Enquiry",
    lead: "Reply in 48 hours",
    body: "Send quantity, sizes, references and the date you need the goods. No account needed."
  },
  {
    title: "Quote",
    lead: "2–3 working days",
    body: "A costed spec, sample plan and delivery schedule, with freight and duties shown separately."
  },
  {
    title: "Sample approval",
    lead: "7–10 days",
    body: "Woven on the production loom and couriered to you. Nothing goes into the run before sign-off."
  },
  {
    title: "Production & delivery",
    lead: "4–6 weeks",
    body: "Weekly progress photos, pre-shipment check on every piece, plastic-free export packing."
  }
];

const CLIENT_LOGOS = [
  "NORTH & LOOM",
  "ATELIER AANGAN",
  "HOTEL KAVERI",
  "MAISON RUG",
  "THE STORE CO."
];

const TESTIMONIALS = [
  {
    quote:
      "We specified fourteen rugs for a boutique hotel in Jaipur. The dye lots matched across every room, and the samples arrived in nine days.",
    name: "Meera Shah",
    role: "Principal, Studio Aangan"
  },
  {
    quote:
      "Our first private-label run was sixty cushions. Reordering eighteen months later, the saved spec sheet meant the second run was identical.",
    name: "Rohit Malhotra",
    role: "Founder, North & Loom"
  }
];

const CERTS = ["OEKO-TEX Standard 100", "GOTS certified cotton", "GRS recycled fibres"];

const MINI_FAQ = [
  {
    q: "What is the minimum order?",
    a: "50 pieces per design for production. Sampling starts at a single piece, and the sample fee is credited against the production run."
  },
  {
    q: "How long does a run take?",
    a: "Sampling takes 7–10 days. Production is 4–6 weeks after sample approval, depending on the weave and quantity, plus shipping."
  },
  {
    q: "Do you send samples before production?",
    a: "Always. The sample is woven on the same loom, yarn and dye lot as your run, then couriered for approval. Up to three colour swatches are free."
  },
  {
    q: "What are the payment terms?",
    a: "50% with the purchase order and 50% before dispatch. Export orders can be quoted on a letter of credit at 30 days."
  },
  {
    q: "How do you ship?",
    a: "Pan-India and to 18+ export markets, FOB or CIF. Export cartons are plastic-free, pallet-ready and labelled to your instructions."
  }
];

/* ------------------------------------------------------------------ */
/* Icons — small line illustrations used across the page              */
/* ------------------------------------------------------------------ */

const Icon = ({ name, className = "" }) => {
  const paths = {
    ruler: (
      <>
        <rect x="3" y="8" width="18" height="8" rx="1.5" />
        <path d="M7 8v3M11 8v4M15 8v3M19 8v4" />
      </>
    ),
    thread: (
      <>
        <path d="M6 4h9a3 3 0 0 1 0 6H6z" />
        <path d="M6 10h11a3 3 0 0 1 0 6H6z" />
        <path d="M6 16h7a2 2 0 0 1 0 4H6zM6 4v16" />
      </>
    ),
    leaf: (
      <>
        <path d="M20 4c-9 0-14 4.5-14 10a6 6 0 0 0 6 6c5.5 0 8-5 8-16z" />
        <path d="M4 20c2.5-5 6-8.5 11-11" />
      </>
    ),
    pattern: (
      <>
        <path d="M12 3 21 12l-9 9L3 12z" />
        <path d="M12 7.5 16.5 12 12 16.5 7.5 12z" />
      </>
    ),
    box: (
      <>
        <path d="M3.5 8.5 12 4l8.5 4.5v7L12 20l-8.5-4.5z" />
        <path d="M3.5 8.5 12 13l8.5-4.5M12 13v7" />
      </>
    ),
    tag: (
      <>
        <path d="M4 4h7l9 9-7 7-9-9z" />
        <circle cx="8.5" cy="8.5" r="1.4" />
      </>
    ),
    check: <path d="m4 12.5 5 5L20 6.5" />,
    arrow: <path d="M4 12h15m0 0-5.5-5.5M19 12l-5.5 5.5" />
  };

  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths[name]}
    </svg>
  );
};

/* ------------------------------------------------------------------ */
/* Page                                                               */
/* ------------------------------------------------------------------ */

export default function BulkOrders() {
  const [swatch, setSwatch] = useState(SWATCHES[0]);
  const [flowProgress, setFlowProgress] = useState(0);
  const [showSticky, setShowSticky] = useState(true);
  const flowRef = useRef(null);

  /* Timeline rail fills as the process section scrolls through the viewport. */
  useEffect(() => {
    const node = flowRef.current;
    if (!node) return undefined;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setFlowProgress(1);
      return undefined;
    }

    const update = () => {
      const rect = node.getBoundingClientRect();
      const viewport = window.innerHeight;
      const travelled = viewport * 0.85 - rect.top;
      const distance = Math.max(rect.height, 240);
      setFlowProgress(Math.min(1, Math.max(0, travelled / distance)));
    };

    /* Time-throttled rather than rAF: rAF stops in background tabs, which
       would leave the rail empty when a visitor comes back to the tab. */
    let lastRun = 0;
    const onScroll = () => {
      const now = window.performance.now();
      if (now - lastRun < 60) return;
      lastRun = now;
      update();
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  /* Hide the phone-only sticky CTA while the RFQ card is on screen, so it
     can never sit on top of the form's own submit button. */
  useEffect(() => {
    const update = () => {
      const node = document.getElementById("rfq");
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const inView =
        rect.top < window.innerHeight * 0.85 && rect.bottom > window.innerHeight * 0.15;
      setShowSticky(!inView);
    };

    let lastRun = 0;
    const onScroll = () => {
      const now = window.performance.now();
      if (now - lastRun < 80) return;
      lastRun = now;
      update();
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div className="bo-page">
      <PageMeta
        title="Custom & Bulk Orders — Handwoven Textiles for Trade | WovenHaat"
        description="Custom sizes, DMC-matched colours, private label and MOQ 50 pieces. Handwoven rugs, cushions and throws for retailers, interior designers, hotels and online brands. Quote within 48 hours."
      />

      {/* 1 — HERO --------------------------------------------------- */}
      <header className="page-hero bo-hero">
        <Container>
          <nav aria-label="Breadcrumb">
            <ol className="breadcrumb">
              <li>
                <Link to={ROUTES.home}>Home</Link>
              </li>
              <li aria-current="page">Custom &amp; bulk orders</li>
            </ol>
          </nav>

          <div className="bo-hero__grid">
            <div className="bo-hero__copy">
              <span className="bo-eyebrow bo-eyebrow--light">For business</span>
              <h1 className="bo-hero__title">
                <span>Your design,</span>
                <span>
                  <em>our looms</em>
                </span>
              </h1>
              <p className="bo-hero__lead">
                Handwoven rugs, cushions and throws made to your sizes, colours and
                labels — from 50 pieces, with a physical sample before you commit to
                the run. The same looms and OEKO-TEX standards as our retail range.
              </p>

              <div className="bo-hero__actions">
                <Button as="a" href="#rfq" variant="primary" arrow>
                  Request a quote
                </Button>
                <span className="bo-hero__download">
                  <a className="bo-textlink" href={CATALOGUE} download>
                    Download catalogue
                    <Icon name="arrow" />
                  </a>
                  <span className="bo-hero__filesize">PDF, 3.4 KB</span>
                </span>
              </div>

              <ul className="bo-trust">
                {TRUST.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="bo-hero__art">
              <figure className="bo-hero__main">
                <img
                  src="/bulk-order-carpets.jpg"
                  alt="Rolls of handwoven carpets stacked in the Panipat workshop"
                  width="1200"
                  height="1500"
                  decoding="async"
                />
                <figcaption>Fig. 01 — Woven carpet rolls, Panipat workshop</figcaption>
              </figure>
              <figure className="bo-hero__tile bo-hero__tile--rug">
                <img
                  src="/product-images-v2/boho-jute-area-rug-room-image.jpg"
                  alt="Braided jute area rug styled in a living room"
                  width="600"
                  height="750"
                  loading="lazy"
                  decoding="async"
                />
                <figcaption>Fig. 02 — Braided jute rug</figcaption>
              </figure>
              <figure className="bo-hero__tile bo-hero__tile--cushion">
                <img
                  src="/product-images-v2/chenille-bolster-cushion.jpg"
                  alt="Handwoven chenille bolster cushion"
                  width="600"
                  height="400"
                  loading="lazy"
                  decoding="async"
                />
              </figure>
              <div className="bo-badge">
                <span className="bo-badge__num">48</span>
                <span className="bo-badge__text">
                  <strong>Quote within 48 hours</strong>
                  <small>Sample plan and lead time included</small>
                </span>
              </div>
            </div>
          </div>
        </Container>
        <span className="bo-selvedge" aria-hidden="true" />
      </header>

      {/* 2 — WHO WE WORK WITH --------------------------------------- */}
      <section className="bo-who" aria-labelledby="bo-who">
        <Container>
          <div className="bo-who__grid">
            <div className="bo-who__head">
              <span className="bo-eyebrow">
                <em>01</em> / Who we work with
              </span>
              <h2 id="bo-who">Built for the way trade buys</h2>
              <p>
                Four kinds of brief land on the same looms. Each one gets its own spec
                sheet, sampling plan and delivery schedule.
              </p>
            </div>

            <ul className="bo-audiences bo-who__list">
              {AUDIENCES.map((item, index) => (
                <li className="bo-audience" key={item.title}>
                  <span className="bo-audience__num" aria-hidden="true">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.benefit}</p>
                  </div>
                  <Icon name="arrow" className="bo-audience__arrow" />
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>

      {/* 3 — WHAT YOU CAN CUSTOMISE --------------------------------- */}
      <section className="bo-custom-sec" aria-labelledby="bo-customise">
        <Container>
          <div className="bo-custom__head">
            <div>
              <span className="bo-eyebrow">
                <em>02</em> / What you can customise
              </span>
              <h2 id="bo-customise">Six things, down to the last detail</h2>
            </div>
            <p>
              Everything below is quoted on the same spec sheet, so a change in one
              line shows up in the price before the loom starts.
            </p>
          </div>

          <div className="bo-custom__grid">
            <ul className="bo-spec bo-custom__body">
              {CUSTOMISE.map((item) => (
                <li className="bo-spec__item" key={item.title}>
                  <span className="bo-spec__icon">
                    <Icon name={item.icon} />
                  </span>
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </li>
              ))}
            </ul>

            <div className="bo-swatches" aria-labelledby="bo-swatches-h">
              <span className="bo-swatches__punch" aria-hidden="true" />
              <div className="bo-swatches__intro">
                <span className="bo-label">Shade card</span>
                <h3 id="bo-swatches-h">Match a colour</h3>
                <p>
                  The house palette, with DMC references for the dye house. Pick one
                  and quote the code in your enquiry.
                </p>
              </div>

              <div className="bo-swatches__body">
                <div
                  className="bo-swatches__row"
                  role="group"
                  aria-label="House colour palette"
                >
                  {SWATCHES.map((item) => (
                    <button
                      key={item.name}
                      type="button"
                      className={`bo-swatch${
                        swatch.name === item.name ? " is-selected" : ""
                      }`}
                      style={{ "--swatch": item.hex }}
                      aria-pressed={swatch.name === item.name}
                      aria-label={`${item.name}, ${item.code}`}
                      onClick={() => setSwatch(item)}
                    >
                      <span className="bo-swatch__chip" aria-hidden="true" />
                      <span className="bo-swatch__tick" aria-hidden="true" />
                      <span className="bo-swatch__name">{item.name}</span>
                      <span className="bo-swatch__code">{item.code}</span>
                    </button>
                  ))}
                </div>
                <p className="bo-swatches__selected" aria-live="polite">
                  <strong>{swatch.name}</strong> · {swatch.code} · {swatch.hex}
                </p>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 4 — HOW IT WORKS ------------------------------------------- */}
      <section className="bo-flow-sec" aria-labelledby="bo-flow-h">
        <Container>
          <div className="bo-flow__head">
            <div>
              <span className="bo-eyebrow">
                <em>03</em> / How it works
              </span>
              <h2 id="bo-flow-h">Brief to dispatch, in four steps</h2>
            </div>
            <p>
              Typical lead times below. The clock starts when the brief is complete,
              not when the first email lands.
            </p>
          </div>

          <div
            className="bo-flow"
            ref={flowRef}
            style={{ "--bo-progress": flowProgress }}
          >
            <div className="bo-flow__rail" aria-hidden="true">
              <span className="bo-flow__fill" />
            </div>
            <ol className="bo-flow__list">
              {FLOW.map((step, index) => (
                <li className="bo-flow__step" key={step.title}>
                  <span className="bo-flow__node" aria-hidden="true" />
                  <span className="bo-flow__num" aria-hidden="true">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="bo-flow__lead">{step.lead}</span>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </Container>
      </section>

      {/* 5 — RFQ ---------------------------------------------------- */}
      <section className="bo-rfq-sec" id="rfq" aria-labelledby="bo-rfq-h">
        <Container>
          <div className="bo-rfq-layout">
            <aside className="bo-rfq__aside">
              <span className="bo-eyebrow">
                <em>04</em> / The enquiry
              </span>
              <h3>What we need from you</h3>
              <p>Three short steps. Nothing is charged and no account is created.</p>

              <ul className="bo-rfq__checklist">
                <li>
                  <Icon name="check" />
                  Company, contact and country
                </li>
                <li>
                  <Icon name="check" />
                  Product, size and quantity
                </li>
                <li>
                  <Icon name="check" />
                  Delivery city and date
                </li>
              </ul>

              <div className="bo-rfq__promise">
                <span className="bo-label">What you get</span>
                <p>
                  A costed quote, sample plan and lead time — reviewed by the studio
                  that will weave the run.
                </p>
                <a className="bo-rfq__mail" href={`mailto:${CONTACT.email}`}>
                  {CONTACT.email}
                </a>
                <span className="bo-rfq__hours">Reply within 48 hours · Mon–Sat</span>
              </div>
            </aside>

            <div className="bo-rfq-card">
              <BulkEnquiryForm headingId="bo-rfq-h" />
            </div>
          </div>
        </Container>
      </section>

      {/* 6 — PROOF --------------------------------------------------- */}
      <section className="bo-proof-sec" aria-labelledby="bo-proof-h">
        <Container>
          <div className="bo-proof__head">
            <div>
              <span className="bo-eyebrow">
                <em>05</em> / Proof
              </span>
              <h2 id="bo-proof-h">Already on shelves and in rooms</h2>
            </div>
            <p>Selected partners. Full references available on request.</p>
          </div>

          {/* TODO(content): replace these placeholder wordmarks with approved
              client logos before launch. */}
          <ul className="bo-logos" aria-label="Client wordmark placeholders">
            {CLIENT_LOGOS.map((logo) => (
              <li key={logo} className="bo-logo">
                {logo}
              </li>
            ))}
          </ul>
          <p className="bo-logos__note">
            Placeholder client names for layout — real logos to be added.
          </p>

          <div className="bo-proof">
            {TESTIMONIALS.map((item) => (
              <figure className="bo-quote" key={item.name}>
                <blockquote>{item.quote}</blockquote>
                <figcaption>
                  <strong>{item.name}</strong>
                  <small>{item.role}</small>
                </figcaption>
              </figure>
            ))}
          </div>

          <ul className="bo-certs">
            {CERTS.map((cert) => (
              <li key={cert}>
                <Link to={ROUTES.sustainability} className="bo-cert">
                  {cert}
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* 7 — MINI FAQ ------------------------------------------------ */}
      <section className="bo-faq-sec" aria-labelledby="bo-faq-h">
        <Container>
          <div className="bo-faq__grid">
            <div className="bo-faq__head">
              <span className="bo-eyebrow">
                <em>06</em> / Before you ask
              </span>
              <h2 id="bo-faq-h">Trade questions, answered</h2>
              <p>Lead times, sampling and payment terms — the short version.</p>
            </div>

            <div className="bo-faq__body">
              <div className="bo-faq">
                {MINI_FAQ.map((item) => (
                  <details key={item.q}>
                    <summary>
                      {item.q}
                      <span className="bo-faq__icon" aria-hidden="true" />
                    </summary>
                    <div>{item.a}</div>
                  </details>
                ))}
              </div>

              <p className="bo-faq__link">
                Delivery, payments and care detail live in the{" "}
                <Link to={ROUTES.faq}>help centre</Link>.
              </p>
            </div>
          </div>
        </Container>
      </section>

      {/* 8 — CLOSING BAND -------------------------------------------- */}
      <section className="bo-talk" aria-labelledby="bo-talk-h">
        <span className="bo-selvedge" aria-hidden="true" />
        <Container className="bo-talk__inner">
          <div className="bo-talk__copy">
            <span className="bo-eyebrow bo-eyebrow--light">07 / The studio</span>
            <h2 id="bo-talk-h">
              Prefer to <em>talk</em>?
            </h2>
            <p>
              Tell us the brief and we will tell you what is possible. WhatsApp or
              email reaches the same studio that quotes the work.
            </p>
            <span className="bo-talk__hours">Studio hours · Mon–Sat, 9:00–18:00 IST</span>
          </div>
          <div className="bo-talk__actions">
            <Button
              as="a"
              href={CONTACT.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              variant="primary"
            >
              WhatsApp the studio
            </Button>
            <Button as="a" href={`mailto:${CONTACT.email}`} variant="outline-light">
              {CONTACT.email}
            </Button>
          </div>
        </Container>
      </section>

      {/* Phone-only CTA, hidden while the RFQ card is visible. */}
      <a className={`bo-sticky${showSticky ? " is-visible" : ""}`} href="#rfq">
        Request a quote
      </a>
    </div>
  );
}
