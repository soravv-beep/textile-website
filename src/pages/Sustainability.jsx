/**
 * Sustainability (Dev 1) — route /sustainability.
 *
 * Tone rules for this page: no greenwashing, no invented results. Every number
 * is either a published target or explicitly marked as a working estimate, and
 * certifications only appear with a visible "on request" state until the
 * licence copies are verified.
 *
 * Sections
 *   1. .page-hero + breadcrumb — promise, intro, natural-fibre photograph
 *   2. Impact targets — useCountUp counters, each with a footnote
 *   3. Materials — accessible tabs (arrow keys) with texture image + facts
 *   4. Certifications — Card grid with scope, certificate number, PDF link
 *   5. From fibre to floor — tan rail draws in on scroll
 *   6. People first — artisan image + partner code checklist
 *   7. Care & longevity — three cards linking to the FAQ care guide
 *   8. Commitments — table with text-labelled progress bars
 *   9. Closing band — contact and bulk-order CTAs
 */
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import PageMeta from "../components/PageMeta.jsx";
import Button from "../components/ui/Button.jsx";
import Card from "../components/ui/Card.jsx";
import Container from "../components/ui/Container.jsx";
import SectionHeading from "../components/ui/SectionHeading.jsx";
import Tag from "../components/ui/Tag.jsx";
import { useCountUp } from "../hooks/useCountUp.js";
import { ROUTES } from "../constants/routes.js";

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

/*
 * TODO(content): these are roadmap targets, not audited results. Replace the
 * values with measured figures and update the footnotes before launch — do not
 * present a target as an achievement.
 */
const IMPACT = [
  {
    target: 100,
    suffix: "%",
    label: "Plastic-free packaging",
    note: "Target 2026 — every order dispatched without single-use plastic."
  },
  {
    target: 60,
    suffix: "%",
    label: "Recycled fibre in flatweaves",
    note: "Target 2027 — share of certified recycled yarn across the dhurrie range."
  },
  {
    target: 48,
    suffix: "",
    label: "Artisan households",
    note: "Target 2027 — partner count; the current baseline is being audited."
  },
  {
    target: 90,
    suffix: "%",
    label: "Traceable fibre",
    note: "Target 2028 — share of yarn we can trace back to a named supplier."
  }
];

const MATERIALS = [
  {
    id: "organic-cotton",
    label: "Organic Cotton",
    tag: "Plant fibre",
    image: "/product-images-v2/coral-cotton-accent-rug-second.jpg",
    alt: "Close-up of a coral handwoven cotton rug with an ivory geometric border",
    origin:
      "Rain-fed farms in Kutch and Vidarbha, spun by cooperatives we buy from directly rather than through a yarn trader.",
    better:
      "A renewable fibre that is breathable, soft against skin and biodegradable at the end of its life. Organic farming avoids the synthetic pesticide load of conventional cotton.",
    care: "Cold machine wash on a gentle cycle, line dry in shade, and skip bleach and fabric softener."
  },
  {
    id: "recycled-fibre",
    label: "Recycled Fibre",
    tag: "Regenerated",
    image: "/product-images-v2/himalayan-wool-throw.webp",
    alt: "Textured woven throw photographed in daylight, used as a recycled-fibre texture reference",
    origin:
      "Panipat's recycling cluster, where textile off-cuts and post-consumer wool are sorted, shredded and re-spun into new yarn.",
    better:
      "Keeps usable fibre out of landfill and reduces demand for virgin wool. Dark and heathered shades need less re-dyeing, which saves water at the dye house.",
    care: "Vacuum gently, spot clean with cool water, and use a professional clean for deep soil."
  },
  {
    id: "wool",
    label: "Wool",
    tag: "Animal fibre",
    image: "/product-images-v2/charcoal-wool-area-rug-second.jpg",
    alt: "Macro photograph of the dense pile of a charcoal wool rug",
    origin:
      "Hand-spun desi wool from small flocks in Rajasthan and Kutch, bought at the fleece rather than at auction.",
    better:
      "Durable, naturally stain-resistant and warm underfoot. A wool rug holds its shape for decades and needs less washing than a synthetic pile.",
    care: "Air it between seasons, blot spills immediately, dry clean rather than wash, and never wring."
  },
  {
    id: "jute",
    label: "Jute",
    tag: "Plant fibre",
    image: "/product-images-v2/boho-jute-area-rug.webp",
    alt: "Braided natural jute rug with a raised border on a pale floor",
    origin:
      "Rain-fed jute from smallholders in Bengal and Assam, retted and spun close to where it is grown.",
    better:
      "A fast-growing, low-input plant fibre that is strong, fully biodegradable and needs no irrigation beyond the monsoon.",
    care: "Spot clean only, keep it dry, vacuum without a beater bar, and rotate the rug every few months."
  }
];

/*
 * TODO(content): only display certifications the business actually holds.
 * Keep the certificate number and PDF hidden ("On request") until the licence
 * copy and its validity dates have been verified — never publish a mark we
 * cannot evidence.
 */
const CERTIFICATIONS = [
  {
    id: "oeko-tex",
    mark: "OEKO-TEX®",
    sub: "STANDARD 100",
    tag: "Textile safety",
    meaning: "Tests finished textiles and the dyes used on them for harmful substances.",
    scope: "Dyes, yarns, threads and the finished piece.",
    number: null,
    pdf: null
  },
  {
    id: "gots",
    mark: "GOTS",
    sub: "Organic textile standard",
    tag: "Organic",
    meaning: "Verifies organic fibre content and processing from farm to finished textile.",
    scope: "Cotton fibre, spinning and weaving partners.",
    number: null,
    pdf: null
  },
  {
    id: "grs",
    mark: "GRS",
    sub: "Global Recycled Standard",
    tag: "Recycled",
    meaning: "Tracks recycled content and social criteria through the supply chain.",
    scope: "Regenerated wool and recycled yarn lines.",
    number: null,
    pdf: null
  },
  {
    id: "iso",
    mark: "ISO",
    sub: "9001 quality management",
    tag: "Quality",
    meaning: "Documents consistent quality management and corrective processes.",
    scope: "Studio and production partners.",
    number: null,
    pdf: null
  }
];

const PROCESS = [
  {
    title: "Sourcing",
    fact: "Natural fibres come from named cooperatives and smallholders — no anonymous yarn traders."
  },
  {
    title: "Dyeing",
    fact: "Low-impact dyes, with spent dye bath treated on site before any discharge."
  },
  {
    title: "Weaving",
    fact: "Handloom only across our partner workshops; no power looms in the supply chain."
  },
  {
    title: "Finishing",
    fact: "Fringes are knotted by hand and pieces are steamed, checked and folded without plastic."
  },
  {
    title: "Shipping",
    fact: "Recycled cartons for retail orders; sea freight for export wherever the timeline allows."
  }
];

const PEOPLE = [
  "Written wage agreements above the local legal minimum",
  "Safe looms, ventilation, drinking water and clean washrooms",
  "Paid training for new weavers, including women returning to work",
  "No child labour, checked at every partner visit"
];

const CARE = [
  {
    title: "Wash",
    body: "Cold water, gentle detergent, no bleach. Wool and jute should never go in a machine.",
    link: `${ROUTES.faq}#care`
  },
  {
    title: "Store",
    body: "Roll rugs pile-out, never fold. Wrap in breathable cotton and keep away from damp.",
    link: `${ROUTES.faq}#care`
  },
  {
    title: "Repair",
    body: "A loose fringe or a pulled thread can be rewoven. Send a photo before it spreads.",
    link: ROUTES.contact
  }
];

/*
 * TODO(content): progress values are internal working estimates, not audited
 * results. Replace them with measured progress before launch.
 */
const COMMITMENTS = [
  {
    goal: "Remove single-use plastic from all packaging",
    year: "2026",
    status: "In progress",
    progress: 70
  },
  {
    goal: "100% certified organic cotton across the range",
    year: "2027",
    status: "In progress",
    progress: 55
  },
  {
    goal: "Publish an independently audited impact report",
    year: "2026",
    status: "Planned",
    progress: 20
  },
  {
    goal: "Living-wage review with every partner cluster",
    year: "2027",
    status: "In progress",
    progress: 40
  }
];

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

function ImpactStat({ item }) {
  const { ref, value } = useCountUp(item.target, { duration: 1500 });
  return (
    <div className="sust-stat" ref={ref}>
      <p className="sust-stat__value">
        {Math.round(value)}
        {item.suffix}
      </p>
      <p className="sust-stat__label">{item.label}</p>
      <p className="sust-stat__note">{item.note}</p>
    </div>
  );
}

const Tick = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="m4 12.5 5 5L20 6.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Sustainability() {
  const [tab, setTab] = useState(MATERIALS[0].id);
  const [flowDrawn, setFlowDrawn] = useState(false);
  const tabRefs = useRef([]);
  const flowRef = useRef(null);

  const activeTab = MATERIALS.find((item) => item.id === tab) ?? MATERIALS[0];

  /* Draw the tan process rail the first time the section is reached. */
  useEffect(() => {
    const node = flowRef.current;
    if (!node) return undefined;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setFlowDrawn(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setFlowDrawn(true);
          observer.disconnect();
        }
      },
      { threshold: 0.3 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const onTabKeyDown = (event, index) => {
    const last = MATERIALS.length - 1;
    let next = null;
    if (event.key === "ArrowRight") next = index === last ? 0 : index + 1;
    if (event.key === "ArrowLeft") next = index === 0 ? last : index - 1;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = last;
    if (next === null) return;
    event.preventDefault();
    setTab(MATERIALS[next].id);
    tabRefs.current[next]?.focus();
  };

  return (
    <div className="sust-page">
      <PageMeta
        title="Sustainability & Certifications — Materials, People, Commitments | WovenHaat"
        description="Where our cotton, wool, jute and recycled fibres come from, what our certifications cover, how pieces are made, and the targets we are still working towards."
      />

      {/* 1 — HERO ------------------------------------------------ */}
      <header className="page-hero sust-hero">
        <Container>
          <nav aria-label="Breadcrumb">
            <ol className="breadcrumb">
              <li>
                <Link to={ROUTES.home}>Home</Link>
              </li>
              <li aria-current="page">Sustainability</li>
            </ol>
          </nav>

          <div className="sust-hero__grid">
            <div>
              <span className="eyebrow">Our promise</span>
              <h1 className="sust-hero__title">Made to last, made to care</h1>
              <p className="sust-hero__lead">
                We weave slowly, in small runs, with natural fibres and handlooms.
                This page is what we can evidence today — and the targets we are
                still working towards.
              </p>
              <p className="sust-hero__note">
                No offsets dressed up as action. Where a number is not verified, we
                say so.
              </p>
            </div>

            <figure className="sust-hero__media">
              <img
                src="/sustainability/natural-fibres.jpg"
                alt="Cotton bolls, jute twine, undyed wool skeins and wooden knitting needles on linen"
                width="880"
                height="1184"
                decoding="async"
              />
              <figcaption>Cotton, jute and wool — the fibres we build on.</figcaption>
            </figure>
          </div>
        </Container>
      </header>

      {/* 2 — IMPACT TARGETS -------------------------------------- */}
      <section className="sust-section sust-section--tight" aria-labelledby="sust-impact-h">
        <Container>
          <SectionHeading
            id="sust-impact-h"
            label="What we are aiming for"
            title="Targets, not trophies"
            subtitle="Each figure below is a commitment with a year attached. We publish a result only once it has been measured."
          />

          <div className="sust-stats">
            {IMPACT.map((item) => (
              <ImpactStat key={item.label} item={item} />
            ))}
          </div>

          <p className="sust-note">
            These are working targets from our roadmap. The first audited impact
            report is planned for 2026; until then, nothing here is presented as an
            achieved result.
          </p>
        </Container>
      </section>

      {/* 3 — MATERIALS ------------------------------------------- */}
      <section className="sust-section sust-section--panel" id="materials" aria-labelledby="sust-materials-h">
        <Container>
          <SectionHeading
            id="sust-materials-h"
            label="Materials"
            title="Four fibres we know well"
            subtitle="What each one is, where it comes from, and how to keep it out of landfill."
          />

          <div className="sust-tabs" role="tablist" aria-label="Material guides">
            {MATERIALS.map((item, index) => (
              <button
                key={item.id}
                ref={(node) => {
                  tabRefs.current[index] = node;
                }}
                type="button"
                role="tab"
                id={`sust-tab-${item.id}`}
                className="sust-tab"
                aria-selected={tab === item.id}
                aria-controls={`sust-panel-${item.id}`}
                tabIndex={tab === item.id ? 0 : -1}
                onClick={() => setTab(item.id)}
                onKeyDown={(event) => onTabKeyDown(event, index)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div
            className="sust-panel"
            role="tabpanel"
            id={`sust-panel-${activeTab.id}`}
            aria-labelledby={`sust-tab-${activeTab.id}`}
            tabIndex={0}
          >
            <figure className="sust-panel__media">
              <img src={activeTab.image} alt={activeTab.alt} loading="lazy" decoding="async" />
            </figure>

            <div className="sust-panel__body">
              <div className="sust-panel__head">
                <h3>{activeTab.label}</h3>
                <Tag tone="tan">{activeTab.tag}</Tag>
              </div>

              <dl className="sust-facts">
                <div>
                  <dt>Where it comes from</dt>
                  <dd>{activeTab.origin}</dd>
                </div>
                <div>
                  <dt>Why we use it</dt>
                  <dd>{activeTab.better}</dd>
                </div>
                <div>
                  <dt>Care</dt>
                  <dd>{activeTab.care}</dd>
                </div>
              </dl>
            </div>
          </div>

          <p className="sust-note">
            Material descriptions are written with our suppliers. Certification
            scope is listed separately below.
          </p>
        </Container>
      </section>

      {/* 4 — CERTIFICATIONS -------------------------------------- */}
      <section className="sust-section" id="certifications" aria-labelledby="sust-cert-h">
        <Container>
          <SectionHeading
            id="sust-cert-h"
            label="Certifications"
            title="Paperwork we can show"
            subtitle="A certification only means something with a licence number and a scope. We publish both, or we do not claim the mark."
          />

          <div className="sust-certs">
            {CERTIFICATIONS.map((cert) => (
              <Card as="article" key={cert.id} className="sust-cert" padded>
                <div className="sust-cert__head">
                  <span className="sust-cert__mark">
                    <strong>{cert.mark}</strong>
                    <small>{cert.sub}</small>
                  </span>
                  <Tag tone="eco">{cert.tag}</Tag>
                </div>

                <p className="sust-cert__meaning">{cert.meaning}</p>

                <dl className="sust-cert__meta">
                  <div>
                    <dt>Scope</dt>
                    <dd>{cert.scope}</dd>
                  </div>
                  <div>
                    <dt>Certificate no.</dt>
                    <dd>{cert.number || "On request"}</dd>
                  </div>
                </dl>

                {cert.pdf ? (
                  <a className="sust-cert__download" href={cert.pdf} download>
                    Download certificate (PDF)
                  </a>
                ) : (
                  <span
                    className="sust-cert__download is-pending"
                    title="The PDF is published once the certificate and licence number are verified."
                  >
                    Download certificate (PDF)
                  </span>
                )}
              </Card>
            ))}
          </div>

          <p className="sust-note">
            Certificate numbers and PDFs are supplied once verification is complete.
            Ask the studio if you need a copy for a tender or a project file.
          </p>
        </Container>
      </section>

      {/* 5 — FROM FIBRE TO FLOOR --------------------------------- */}
      <section className="sust-section sust-section--panel" id="process" aria-labelledby="sust-process-h">
        <Container>
          <SectionHeading
            id="sust-process-h"
            label="From fibre to floor"
            title="Five steps, one accountable chain"
            subtitle="Every step below is a decision that changes the footprint of the finished piece."
          />

          <div className={`sust-flow${flowDrawn ? " is-drawn" : ""}`} ref={flowRef}>
            <span className="sust-flow__rail" aria-hidden="true" />
            <ol className="sust-flow__list">
              {PROCESS.map((step, index) => (
                <li className="sust-flow__step" key={step.title}>
                  <span className="sust-flow__dot" aria-hidden="true">
                    {index + 1}
                  </span>
                  <h3>{step.title}</h3>
                  <p>{step.fact}</p>
                </li>
              ))}
            </ol>
          </div>
        </Container>
      </section>

      {/* 6 — PEOPLE FIRST ---------------------------------------- */}
      <section className="sust-section" id="people" aria-labelledby="sust-people-h">
        <Container className="sust-people">
          <figure className="sust-people__media">
            <img
              src="/sustainability/artisan-hands.jpg"
              alt="An artisan's hands threading terracotta yarn through a wooden handloom"
              width="1248"
              height="832"
              loading="lazy"
              decoding="async"
            />
          </figure>

          <div className="sust-people__body">
            <SectionHeading
              id="sust-people-h"
              label="People first"
              title="The hands behind every piece"
              subtitle="Handloom work is skilled work. Our partner code is written into every purchase order, and checked with the clusters each season."
            />

            <ul className="sust-check">
              {PEOPLE.map((item) => (
                <li key={item}>
                  <span className="sust-check__icon" aria-hidden="true">
                    <Tick />
                  </span>
                  {item}
                </li>
              ))}
            </ul>

            <p className="sust-note">
              We are auditing these commitments with our partner clusters. Findings
              will be published in the first impact report.
            </p>
          </div>
        </Container>
      </section>

      {/* 7 — CARE & LONGEVITY ------------------------------------ */}
      <section className="sust-section sust-section--panel" id="care" aria-labelledby="sust-care-h">
        <Container>
          <SectionHeading
            id="sust-care-h"
            label="Care & longevity"
            title="The greenest piece is the one you keep"
            subtitle="Most textile waste starts with a wash cycle or a storage mistake. These three habits add years."
          />

          <div className="sust-care">
            {CARE.map((item) => (
              <Card as={Link} to={item.link} key={item.title} className="sust-care__card" padded>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
                <span className="sust-care__link">Read the care guide →</span>
              </Card>
            ))}
          </div>
        </Container>
      </section>

      {/* 8 — COMMITMENTS ----------------------------------------- */}
      <section className="sust-section" id="commitments" aria-labelledby="sust-commit-h">
        <Container>
          <SectionHeading
            id="sust-commit-h"
            label="Commitments"
            title="What we have promised, and by when"
            subtitle="Progress is reviewed every quarter. A commitment without a date is a wish, so each one here carries a target year."
          />

          <div className="sust-table-wrap">
            <table className="sust-table">
              <caption className="visually-hidden">
                Sustainability commitments with target year, status and progress
              </caption>
              <thead>
                <tr>
                  <th scope="col">Commitment</th>
                  <th scope="col">Target</th>
                  <th scope="col">Status</th>
                  <th scope="col">Progress</th>
                </tr>
              </thead>
              <tbody>
                {COMMITMENTS.map((row) => (
                  <tr key={row.goal}>
                    <th scope="row">{row.goal}</th>
                    <td data-label="Target">{row.year}</td>
                    <td data-label="Status">
                      <span className={`sust-status sust-status--${row.status === "Planned" ? "planned" : "progress"}`}>
                        {row.status}
                      </span>
                    </td>
                    <td data-label="Progress">
                      <div className="sust-progress">
                        <span
                          className="sust-progress__track"
                          role="progressbar"
                          aria-label={`${row.goal} — progress`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={row.progress}
                        >
                          <span className="sust-progress__fill" style={{ width: `${row.progress}%` }} />
                        </span>
                        <span className="sust-progress__value">{row.progress}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="sust-note">
            Percentages are internal working estimates, not audited results. They are
            replaced with measured progress in the annual report.
          </p>
        </Container>
      </section>

      {/* 9 — CLOSING BAND ---------------------------------------- */}
      <section className="sust-band" aria-labelledby="sust-band-h">
        <Container className="sust-band__inner">
          <div>
            <span className="sust-band__eyebrow">Still curious?</span>
            <h2 id="sust-band-h">Questions about our materials or certificates?</h2>
            <p>
              Ask the studio for a certificate copy, a fibre specification or a
              supplier declaration — we answer with the paperwork we hold.
            </p>
          </div>
          <div className="sust-band__actions">
            <Button as={Link} to={ROUTES.contact} variant="primary">
              Contact the studio
            </Button>
            <Button as={Link} to={ROUTES.bulkOrders} variant="outline-light">
              Bulk &amp; custom orders
            </Button>
          </div>
        </Container>
      </section>
    </div>
  );
}
