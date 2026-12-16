/**
 * Help centre (Dev 1) — FAQ, shipping, returns and product care in one page.
 *
 * Route: /faq. The old /shipping-returns URL redirects here (#shipping), so
 * footer links and any saved bookmarks keep working.
 *
 * Sections
 *   1. Hero: eyebrow, serif headline, live search with match highlighting.
 *   2. Category chips (sticky + horizontally scrollable on phones).
 *   3. FAQ accordion: one open at a time, animated height, per-question anchors.
 *   4. Shipping: rates table + PIN-code delivery estimator.
 *   5. Returns: four-step process, eligibility checklist, custom-order callout.
 *   6. Fabric care: tabbed card for Cotton / Wool / Jute / Chenille.
 *   7. Still need help: WhatsApp, email, contact page + reply time.
 *   8. FAQPage JSON-LD for search engines.
 *
 * Everything is client-side and deterministic: the PIN estimator is labelled
 * indicative, and no enquiry is submitted from this page.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";

import Reveal from "../animations/Reveal.jsx";
import PageMeta from "../components/PageMeta.jsx";
import Button from "../components/ui/Button.jsx";
import Card from "../components/ui/Card.jsx";
import Container from "../components/ui/Container.jsx";
import { Input } from "../components/ui/Field.jsx";
import { CONTACT, ROUTES } from "../constants/routes.js";

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

const CATEGORY_ORDER = ["orders", "shipping", "returns", "payments", "care", "bulk"];

const FAQ_GROUPS = {
  orders: {
    label: "Orders",
    items: [
      {
        id: "order-confirmation",
        q: "When will I receive my order confirmation?",
        a: "As soon as the payment is captured, usually within a minute. If nothing has arrived after 30 minutes, check the spam folder, then write to hello@wovenhaat.example with the amount paid — we will trace the payment and confirm the order manually."
      },
      {
        id: "change-order",
        q: "Can I change or cancel an order after placing it?",
        a: "Yes, if it has not been packed yet — usually within four hours of ordering. Email the order number and the change you need. Once a parcel is dispatched it has to travel back through the returns process, so please check the size and colour before paying."
      },
      {
        id: "custom-size",
        q: "Can I order a custom size or colour?",
        a: "Rugs, cushions and throws can all be woven to a custom size or colourway. Send the details through the bulk and custom orders form; a single piece can be quoted on request, while trade runs start at 50 pieces per design."
      },
      {
        id: "order-status",
        q: "How do I know where my order is?",
        a: "Open My Orders for the live status, or use the tracking link in the dispatch email. The four stages are confirmed, packed, in transit and delivered — each one also triggers an email, so you do not have to keep checking."
      }
    ]
  },
  shipping: {
    label: "Shipping",
    items: [
      {
        id: "shipping-time",
        q: "How long does delivery take?",
        a: "2–4 working days in metro cities, 4–7 working days across the rest of India, and 6–9 working days for the North-East, Jammu & Kashmir and the islands. International orders usually arrive 7–14 business days after dispatch."
      },
      {
        id: "shipping-cost",
        q: "What does shipping cost?",
        a: "Standard shipping is free on orders above ₹1,499. Below that a flat ₹99 applies anywhere in India. Express and international charges are confirmed on the quote before you pay, so there is no surprise at checkout."
      },
      {
        id: "shipping-track",
        q: "How do I track my parcel?",
        a: "A tracking link goes out by email and SMS the moment the courier scans the parcel. The same link stays available inside My Orders, along with the courier name and the expected delivery date."
      },
      {
        id: "shipping-international",
        q: "Do you ship outside India?",
        a: "Yes — to 18+ markets, shipped FOB or CIF depending on the order. Import duties and local taxes are payable by the recipient; the quote lists exactly what is included so your customs broker can plan ahead."
      }
    ]
  },
  returns: {
    label: "Returns",
    items: [
      {
        id: "return-window",
        q: "What is the return window?",
        a: "Seven days from delivery for unused pieces with the tags still attached. Start the return from My Orders or email the order number and we will book a reverse pickup with the same courier."
      },
      {
        id: "return-refund-time",
        q: "When will I get my refund?",
        a: "Once the piece passes its return check — usually 24–48 hours after pickup — the refund is released in 5–7 working days to the original payment method. Cash-on-delivery orders are refunded by bank transfer to the account you share with us."
      },
      {
        id: "return-exchange",
        q: "Can I exchange for a different colour or size?",
        a: "Yes, inside the seven-day window and subject to stock. Any price difference is charged or refunded when the exchange is processed, and the replacement is dispatched in 2–4 working days."
      },
      {
        id: "return-damaged",
        q: "My order arrived damaged. What should I do?",
        a: "Photograph the parcel and the piece within 48 hours of delivery and send the photos to the studio. Transit damage is replaced or refunded in full, with no return shipping charge and no inspection visit."
      }
    ]
  },
  payments: {
    label: "Payments",
    items: [
      {
        id: "payment-methods",
        q: "Which payment methods do you accept?",
        a: "UPI, all major credit and debit cards, net banking and cash on delivery on serviceable PIN codes. International cards are charged in INR, and the conversion is handled by your bank."
      },
      {
        id: "payment-cod",
        q: "Is cash on delivery available?",
        a: "On most serviceable PIN codes, up to ₹20,000 per order. The option appears at checkout once your address is entered; a ₹49 handling fee applies to COD orders."
      },
      {
        id: "payment-security",
        q: "Is my payment information safe?",
        a: "Payments run through a PCI-DSS compliant gateway, and card details never reach our servers. We only receive a masked reference so the payment can be matched to your order."
      },
      {
        id: "payment-invoice",
        q: "Can I get a GST invoice?",
        a: "Yes. Add your GSTIN in the order notes, or email it with the order number within 24 hours of ordering, and the tax invoice is reissued in your business name."
      }
    ]
  },
  care: {
    label: "Product Care",
    items: [
      {
        id: "care-wash",
        q: "Can handwoven rugs be machine washed?",
        a: "No. Vacuum without a beater bar and spot clean spills; for a deep clean use a professional rug cleaner. Cotton cushion covers and throws can go on a cold, gentle cycle, but never a rug."
      },
      {
        id: "care-shedding",
        q: "Is shedding normal in a new wool rug?",
        a: "Yes, for the first few weeks. Loose fibres work free as the pile settles — vacuum gently and it stops. Shedding is a natural part of the weave, not a defect, and is not covered by returns."
      },
      {
        id: "care-sun",
        q: "Will the colours fade in direct sunlight?",
        a: "Natural dyes soften gradually in strong sun. Rotate the piece every few months and keep it out of hours of harsh afternoon light; a sheer curtain is enough to slow the change while keeping the room bright."
      },
      {
        id: "care-store",
        q: "How should I store a rug off-season?",
        a: "Roll it — never fold — pile facing out, wrap it in breathable cotton and keep it dry. Avoid plastic bags, which trap moisture and can mark natural dyes."
      }
    ]
  },
  bulk: {
    label: "Bulk Orders",
    items: [
      {
        id: "bulk-minimum",
        q: "What is the minimum order for trade?",
        a: "50 pieces per design. Sampling starts at a single piece, and the sample fee is credited against the production order once it is confirmed."
      },
      {
        id: "bulk-samples",
        q: "Do you send samples before a production run?",
        a: "Always. The sample is woven on the same loom, yarn and dye lot as the run, then couriered for approval before any loom time is booked."
      },
      {
        id: "bulk-lead-time",
        q: "What lead time should I plan for?",
        a: "Sampling takes 7–10 days, production 4–6 weeks depending on the weave and quantity, plus shipping. Repeat orders on a saved spec sheet move faster because nothing needs re-approving."
      },
      {
        id: "bulk-label",
        q: "Can you produce under my own label?",
        a: "Yes — private-label programmes include your woven labels, care tags, packaging and carton markings. The spec sheet stays on file so reorders match the first run exactly."
      }
    ]
  }
};

/** Every question in one flat list — used by search, anchors and JSON-LD. */
const ALL_QUESTIONS = CATEGORY_ORDER.flatMap((categoryId) =>
  FAQ_GROUPS[categoryId].items.map((item) => ({
    ...item,
    categoryId,
    categoryLabel: FAQ_GROUPS[categoryId].label
  }))
);

const RATES = [
  {
    region: "Metro cities",
    time: "2–4 working days",
    charge: "₹99 flat",
    free: "Free above ₹1,499",
    tracking: "Email + SMS link"
  },
  {
    region: "Rest of India",
    time: "4–7 working days",
    charge: "₹99 flat",
    free: "Free above ₹1,499",
    tracking: "Email + SMS link"
  },
  {
    region: "North-East, J&K, islands",
    time: "6–9 working days",
    charge: "₹99 flat",
    free: "Free above ₹1,499",
    tracking: "Email + SMS link"
  },
  {
    region: "International (18+ markets)",
    time: "7–14 business days",
    charge: "Quoted — FOB / CIF",
    free: "Not applicable",
    tracking: "Air waybill + door to door"
  }
];

/**
 * PIN-code prefixes grouped into honest, indicative delivery bands.
 *
 * TODO(api): this is a mock lookup, not live courier serviceability. Replace it
 * with the courier's PIN-code API before launch and keep the same result shape
 * so the estimator output does not change.
 */
const PIN_ZONES = [
  { digits: ["1", "2", "4", "5"], label: "Metro and major cities", days: "2–4 working days" },
  { digits: ["3", "6"], label: "Tier-2 towns and state capitals", days: "3–5 working days" },
  { digits: ["7", "8"], label: "East and North-East India", days: "4–7 working days" },
  { digits: ["9"], label: "Remote and APS addresses", days: "6–9 working days" }
];

const RETURN_STEPS = [
  {
    title: "Request",
    body: "Open My Orders → Return, or email the order number within seven days of delivery.",
    icon: "request"
  },
  {
    title: "Pack",
    body: "Repack the piece in its original cover with the tags attached. Fold cushions, roll rugs.",
    icon: "pack"
  },
  {
    title: "Pickup",
    body: "We book a reverse pickup with the same courier. Keep the receipt the agent hands over.",
    icon: "pickup"
  },
  {
    title: "Refund",
    body: "After the return check, the refund or exchange is released in 5–7 working days.",
    icon: "refund"
  }
];

const ELIGIBILITY = [
  { ok: true, text: "Unused, with the original tags attached" },
  { ok: true, text: "Return requested within 7 days of delivery" },
  { ok: true, text: "Original packaging, where possible" },
  { ok: true, text: "Exchanges for another colourway, subject to stock" },
  { ok: false, text: "Custom and bulk orders woven to your spec" },
  { ok: false, text: "Cut yardage and made-to-measure pieces" },
  { ok: false, text: "Clearance and final-sale items" },
  { ok: false, text: "Anything washed, used or missing its tags" }
];

const CARE_TABS = [
  {
    id: "cotton",
    label: "Cotton",
    blurb: "Rugs, dhurries and throws",
    wash: "Machine wash cold on a gentle cycle, separately for the first two washes — natural dye can bleed.",
    dry: "Line dry in the shade. Tumble drying shrinks handloom cotton by 3–5%.",
    stain: "Blot, then dab with mild soap and cold water. Never rub a wet dye stain."
  },
  {
    id: "wool",
    label: "Wool",
    blurb: "Pile rugs and cable throws",
    wash: "Dry clean, or hand wash cold with a wool detergent. Never wring or twist.",
    dry: "Roll in a towel to press the water out, then dry flat away from sun and radiators.",
    stain: "Blot at once. For oil, cover with cornflour, leave overnight, then brush out."
  },
  {
    id: "jute",
    label: "Jute",
    blurb: "Braided rugs and baskets",
    wash: "Spot clean only with a damp cloth and mild soap. Never soak jute.",
    dry: "Air dry flat in the shade — direct sun makes the fibre brittle.",
    stain: "Lift solids, dab with cool water, and vacuum once the fibre is fully dry."
  },
  {
    id: "chenille",
    label: "Chenille",
    blurb: "Cushions and soft throws",
    wash: "Cold gentle wash inside out, or dry clean pieces with fringing.",
    dry: "Line dry in the shade and fluff the pile by hand while still damp.",
    stain: "Blot, then dab with cool water and a drop of mild detergent. Do not brush."
  }
];

/* ------------------------------------------------------------------ */
/* Small helpers & icons                                               */
/* ------------------------------------------------------------------ */

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Split text on the search term and wrap matches in <mark>. */
function highlight(text, term) {
  const needle = term.trim();
  if (!needle) return text;
  const lower = needle.toLowerCase();
  const parts = text.split(new RegExp(`(${escapeRegExp(needle)})`, "gi"));
  return parts.map((part, index) =>
    part.toLowerCase() === lower ? (
      <mark key={index} className="hc-mark">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

const Icon = ({ children, className = "" }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    {children}
  </svg>
);

const STEP_ICONS = {
  request: (
    <>
      <path d="M14 3H7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h4" />
      <path d="M9 7h6M9 11h4" />
      <path d="M16 15l3 3-3 3" />
      <path d="M19 18h-6" />
    </>
  ),
  pack: (
    <>
      <path d="M3.5 8.5 12 4l8.5 4.5v7L12 20l-8.5-4.5z" />
      <path d="M3.5 8.5 12 13l8.5-4.5M12 13v7" />
      <path d="M7.7 6.3 16 10.8" />
    </>
  ),
  pickup: (
    <>
      <path d="M3 7h11v9H3z" />
      <path d="M14 10h3.5l3.5 3.5V16h-7" />
      <circle cx="7" cy="18" r="1.6" />
      <circle cx="17.5" cy="18" r="1.6" />
    </>
  ),
  refund: (
    <>
      <path d="M4 11a8 8 0 1 1 2.6 5.9" />
      <path d="M4 5v6h6" />
      <path d="M12 8.5v7M14.2 10.2c0-.9-.9-1.5-2.2-1.5s-2.2.6-2.2 1.5.9 1.3 2.2 1.6 2.2.8 2.2 1.7-.9 1.5-2.2 1.5-2.2-.6-2.2-1.5" />
    </>
  )
};

const CARE_ICONS = {
  wash: (
    <>
      <path d="M12 3.5c3 4 5 6.4 5 9a5 5 0 0 1-10 0c0-2.6 2-5 5-9z" />
      <path d="M10 13.5a2.2 2.2 0 0 0 4 0" />
    </>
  ),
  dry: (
    <>
      <path d="M3 8h10a2.5 2.5 0 1 0-2.4-3.2" />
      <path d="M3 12h13a2.5 2.5 0 1 1-2.4 3.2" />
      <path d="M3 16h7" />
    </>
  ),
  stain: (
    <>
      <path d="M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7z" />
      <path d="M18.5 16.5l.6 1.9 1.9.6-1.9.6-.6 1.9-.6-1.9-1.9-.6 1.9-.6z" />
    </>
  )
};

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function HelpCentre() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(CATEGORY_ORDER[0]);
  const [openId, setOpenId] = useState(null);
  const [pin, setPin] = useState("");
  const [estimate, setEstimate] = useState(null);
  const [pinError, setPinError] = useState("");
  const [care, setCare] = useState(CARE_TABS[0].id);
  const tabRefs = useRef([]);
  const location = useLocation();

  const term = query.trim();
  const isSearching = term.length > 0;

  /* Search runs across every topic; chips take over when the box is empty. */
  const results = useMemo(() => {
    if (isSearching) {
      const needle = term.toLowerCase();
      return ALL_QUESTIONS.filter((item) =>
        `${item.q} ${item.a}`.toLowerCase().includes(needle)
      );
    }
    return FAQ_GROUPS[category].items.map((item) => ({
      ...item,
      categoryId: category,
      categoryLabel: FAQ_GROUPS[category].label
    }));
  }, [category, isSearching, term]);

  const activeTab = CARE_TABS.find((tab) => tab.id === care) ?? CARE_TABS[0];

  /* FAQPage structured data — added to <head> while this page is mounted. */
  const faqSchema = useMemo(
    () => ({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: ALL_QUESTIONS.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a }
      }))
    }),
    []
  );

  useEffect(() => {
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = "hc-faq-schema";
    script.textContent = JSON.stringify(faqSchema);
    document.head.appendChild(script);
    return () => script.remove();
  }, [faqSchema]);

  /* Deep links: open the question behind #hash, or scroll to a section. */
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    if (!id) return undefined;
    const question = ALL_QUESTIONS.find((item) => item.id === id);
    if (question) {
      setQuery("");
      setCategory(question.categoryId);
      setOpenId(id);
    }
    /* Wait for the filtered list and the Reveal transition to settle before
       scrolling, otherwise the 16px reveal offset lands the target under the
       sticky chip bar. */
    const timer = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 420);
    return () => window.clearTimeout(timer);
  }, [location.hash]);

  const handleSearch = (event) => {
    setQuery(event.target.value);
    setOpenId(null);
  };

  const chooseCategory = (id) => {
    setCategory(id);
    setQuery("");
    setOpenId(null);
  };

  const clearSearch = () => {
    setQuery("");
    setOpenId(null);
  };

  const checkPin = (event) => {
    event.preventDefault();
    const code = pin.trim();
    if (!/^[1-9][0-9]{5}$/.test(code)) {
      setEstimate(null);
      setPinError("Enter a valid six-digit PIN code (it cannot start with 0).");
      return;
    }
    const zone = PIN_ZONES.find((entry) => entry.digits.includes(code[0]));
    setPinError("");
    setEstimate({ pin: code, ...zone });
  };

  const onCareKeyDown = (event, index) => {
    const last = CARE_TABS.length - 1;
    let next = null;
    if (event.key === "ArrowRight") next = index === last ? 0 : index + 1;
    if (event.key === "ArrowLeft") next = index === 0 ? last : index - 1;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = last;
    if (next === null) return;
    event.preventDefault();
    setCare(CARE_TABS[next].id);
    tabRefs.current[next]?.focus();
  };

  const statusText = isSearching
    ? `${results.length} ${results.length === 1 ? "answer" : "answers"} for “${term}”`
    : `${FAQ_GROUPS[category].label} — ${results.length} questions`;

  return (
    <div className="hc-page">
      <PageMeta
        title="Help Centre — FAQ, Shipping, Returns & Care | WovenHaat"
        description="Answers on orders, delivery timelines, shipping charges, tracking, returns and refunds, payments and caring for handwoven rugs, cushions and throws."
      />

      {/* 1 — HERO + SEARCH ------------------------------------------- */}
      <header className="page-hero hc-hero">
        <Container>
          <nav aria-label="Breadcrumb">
            <ol className="breadcrumb">
              <li>
                <Link to={ROUTES.home}>Home</Link>
              </li>
              <li aria-current="page">Help centre</li>
            </ol>
          </nav>

          <span className="hc-eyebrow hc-eyebrow--light">Help centre</span>
          <h1 className="hc-hero__title">
            <span>How can</span>{" "}
            <span>we help?</span>
          </h1>
          <p className="hc-hero__lead">
            Search the answer, browse a topic, or go straight to delivery rates and
            returns. Everything below is written to be read once and understood.
          </p>

          <div className="hc-search" role="search">
            <Input
              id="hc-search-input"
              className="hc-search__input"
              label="Search the help centre"
              type="search"
              value={query}
              onChange={handleSearch}
              placeholder="Try “refund”, “wool” or “bulk”"
              autoComplete="off"
              aria-controls="hc-question-results"
            />

            <p
              id="hc-search-status"
              className="hc-search__status"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              {statusText}
            </p>
          </div>
        </Container>
      </header>

      {/* 2 — CATEGORY CHIPS ----------------------------------------- */}
      <div className="hc-chips-bar">
        <Container>
          <div className="hc-chips" role="group" aria-label="Filter questions by topic">
            {CATEGORY_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                className={`hc-chip${!isSearching && category === id ? " is-active" : ""}`}
                aria-pressed={!isSearching && category === id}
                onClick={() => chooseCategory(id)}
              >
                {FAQ_GROUPS[id].label}
              </button>
            ))}
          </div>
        </Container>
      </div>

      {/* 3 — QUESTIONS ---------------------------------------------- */}
      <section className="hc-section" aria-labelledby="hc-questions-h">
        <Container>
          <Reveal className="hc-questions" id="hc-question-results">
            <h2 id="hc-questions-h" className="hc-eyebrow">
              {isSearching ? "Search results" : FAQ_GROUPS[category].label}
            </h2>

            {results.length > 0 ? (
              <ul className="hc-list">
                {results.map((item) => {
                  const isOpen = openId === item.id;
                  return (
                    <li key={item.id} id={item.id} className={`hc-q${isOpen ? " is-open" : ""}`}>
                      <h3 className="hc-q__heading">
                        <button
                          type="button"
                          id={`${item.id}-trigger`}
                          className="hc-q__trigger"
                          aria-expanded={isOpen}
                          aria-controls={`${item.id}-panel`}
                          onClick={() => setOpenId(isOpen ? null : item.id)}
                        >
                          <span className="hc-q__text">{highlight(item.q, term)}</span>
                          {/* plus rotates into a minus when open */}
                          <span className="hc-q__sign" aria-hidden="true">
                            <Icon>
                              <path d="M5 12h14" />
                              <path className="hc-q__bar" d="M12 5v14" />
                            </Icon>
                          </span>
                        </button>
                        <a
                          className="hc-q__anchor"
                          href={`#${item.id}`}
                          aria-label={`Direct link to “${item.q}”`}
                          onClick={() => setOpenId(item.id)}
                        >
                          <Icon>
                            <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2" />
                            <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2" />
                          </Icon>
                        </a>
                      </h3>
                      <div
                        id={`${item.id}-panel`}
                        className="hc-q__panel"
                        role="region"
                        aria-labelledby={`${item.id}-trigger`}
                      >
                        <div className="hc-q__panel-inner">
                          <p>{highlight(item.a, term)}</p>
                          {isSearching && (
                            <p className="hc-q__meta">{item.categoryLabel}</p>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="hc-empty">
                <h3>No answers for “{term}”</h3>
                <p>
                  Nothing in the help centre matches that word yet. Ask the studio
                  directly — a person reads every message and replies within one
                  working day.
                </p>
                <div className="hc-actions">
                  <Button as={Link} to={ROUTES.contact} variant="primary">
                    Ask the studio
                  </Button>
                  <Button variant="outline" onClick={clearSearch}>
                    Clear search
                  </Button>
                </div>
              </div>
            )}
          </Reveal>
        </Container>
      </section>

      {/* 4 — SHIPPING ----------------------------------------------- */}
      <section id="shipping" className="hc-section hc-section--band" aria-labelledby="hc-shipping-h">
        <Container>
          <Reveal>
          <div className="hc-heading">
            <span className="hc-eyebrow">Shipping</span>
            <h2 id="hc-shipping-h">Delivery, charges and tracking</h2>
            <p className="hc-prose">
              Working days exclude Sundays and public holidays. Remote PIN codes can
              add a day or two, and international duties are payable on arrival.
            </p>
          </div>

          <div className="hc-ship-grid">
            <div
              className="hc-table-wrap"
              role="region"
              aria-label="Delivery time, charges and tracking by region"
              tabIndex={0}
            >
              <table className="hc-table">
                <caption className="visually-hidden">
                  Delivery time, shipping charges, free-shipping threshold and tracking
                  by region
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Region</th>
                    <th scope="col">Delivery time</th>
                    <th scope="col">Charges</th>
                    <th scope="col">Free shipping</th>
                    <th scope="col">Tracking</th>
                  </tr>
                </thead>
                <tbody>
                  {RATES.map((row) => (
                    <tr key={row.region}>
                      <th scope="row">{row.region}</th>
                      <td data-label="Delivery time">{row.time}</td>
                      <td data-label="Charges">{row.charge}</td>
                      <td data-label="Free shipping">{row.free}</td>
                      <td data-label="Tracking">{row.tracking}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="hc-estimator">
              <h3>Check your PIN code</h3>
              <p className="hc-estimator__hint">
                An indicative delivery window and charge for your area.
              </p>
              <form className="hc-estimator__form" onSubmit={checkPin} noValidate>
                <Input
                  id="hc-pin"
                  label="Delivery PIN code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={6}
                  value={pin}
                  placeholder="6-digit PIN code"
                  hint="Six digits. We use it only to estimate delivery."
                  error={pinError || undefined}
                  onChange={(event) => {
                    setPin(event.target.value.replace(/[^0-9]/g, ""));
                    setPinError("");
                    setEstimate(null);
                  }}
                />
                <Button type="submit" variant="primary">
                  Check
                </Button>
              </form>

              <div
                id="hc-pin-result"
                className="hc-estimator__result"
                aria-live="polite"
                aria-atomic="true"
              >
                {estimate && (
                  <>
                    <p className="hc-estimator__zone">
                      {estimate.pin} · {estimate.label}
                    </p>
                    <p>
                      {estimate.days} · free above ₹1,499, otherwise ₹99. Cash on
                      delivery on most serviceable PIN codes.
                    </p>
                  </>
                )}
                {!pinError && !estimate && (
                  <p>
                    Enter the PIN code of the delivery address. The courier confirms
                    the exact date after dispatch.
                  </p>
                )}
              </div>
            </div>
          </div>
          </Reveal>
        </Container>
      </section>

      {/* 5 — RETURNS & EXCHANGES ------------------------------------ */}
      <section id="returns" className="hc-section" aria-labelledby="hc-returns-h">
        <Container>
          <Reveal>
          <div className="hc-heading">
            <span className="hc-eyebrow">Returns &amp; exchanges</span>
            <h2 id="hc-returns-h">Seven days, four steps</h2>
            <p className="hc-prose">
              Every piece is checked by hand before dispatch, but a room can still
              surprise you. Here is exactly what happens after you ask to send
              something back.
            </p>
          </div>

          <ol className="hc-steps">
            {RETURN_STEPS.map((step, index) => (
              <li className="hc-step" key={step.title}>
                <span className="hc-step__num" aria-hidden="true">
                  {index + 1}
                </span>
                <Icon className="hc-step__icon">{STEP_ICONS[step.icon]}</Icon>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>

          <div className="hc-return-grid">
            <div>
              <h3 className="hc-subhead">What can come back</h3>
              <ul className="hc-check">
                {ELIGIBILITY.map((rule) => (
                  <li key={rule.text} className={rule.ok ? "is-yes" : "is-no"}>
                    <Icon>
                      {rule.ok ? <path d="m4 12.5 5 5L20 6.5" /> : <path d="M6 6l12 12M18 6 6 18" />}
                    </Icon>
                    <span>{rule.text}</span>
                  </li>
                ))}
              </ul>
            </div>

            <aside className="hc-callout" aria-label="Custom and bulk order policy">
              <h3>Custom &amp; bulk orders are non-returnable</h3>
              <p>
                Anything woven, cut or dyed to your specification — including bulk
                trade runs, made-to-measure sizes and private-label pieces — cannot be
                returned or exchanged. Approve a physical sample before production;
                transit damage is still covered in full.
              </p>
              <Link className="hc-callout__link" to={ROUTES.bulkOrders}>
                Read the bulk order terms →
              </Link>
            </aside>
          </div>
          </Reveal>
        </Container>
      </section>

      {/* 6 — FABRIC CARE -------------------------------------------- */}
      <section id="care" className="hc-section hc-section--band" aria-labelledby="hc-care-h">
        <Container>
          <Reveal>
          <div className="hc-heading">
            <span className="hc-eyebrow">Product care</span>
            <h2 id="hc-care-h">Keep it beautiful for decades</h2>
            <p className="hc-prose">
              Handwoven textiles age well when they are washed, dried and treated for
              their fibre. Pick yours below.
            </p>
          </div>

          <div className="hc-care-card">
            <div className="hc-tabs" role="tablist" aria-label="Fabric care guides">
              {CARE_TABS.map((tab, index) => (
                <button
                  key={tab.id}
                  ref={(node) => {
                    tabRefs.current[index] = node;
                  }}
                  type="button"
                  role="tab"
                  id={`hc-tab-${tab.id}`}
                  className="hc-tab"
                  aria-selected={care === tab.id}
                  aria-controls={`hc-panel-${tab.id}`}
                  tabIndex={care === tab.id ? 0 : -1}
                  onClick={() => setCare(tab.id)}
                  onKeyDown={(event) => onCareKeyDown(event, index)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div
              className="hc-tabpanel"
              role="tabpanel"
              id={`hc-panel-${activeTab.id}`}
              aria-labelledby={`hc-tab-${activeTab.id}`}
              tabIndex={0}
            >
              <p className="hc-tabpanel__blurb">{activeTab.blurb}</p>
              <div className="hc-care-grid">
                {[
                  { key: "wash", label: "Washing", text: activeTab.wash },
                  { key: "dry", label: "Drying", text: activeTab.dry },
                  { key: "stain", label: "Stains", text: activeTab.stain }
                ].map((block) => (
                  <div className="hc-care-item" key={block.key}>
                    <span className="hc-care-item__icon">
                      <Icon>{CARE_ICONS[block.key]}</Icon>
                    </span>
                    <h3>{block.label}</h3>
                    <p>{block.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
          </Reveal>
        </Container>
      </section>

      {/* 7 — STILL NEED HELP ---------------------------------------- */}
      <section id="help" className="hc-section" aria-labelledby="hc-help-h">
        <Container>
          <Reveal>
            <Card className="hc-help" radius={24}>
              <div>
                <span className="hc-eyebrow">Still need help?</span>
                <h2 id="hc-help-h">Talk to a person, not a form</h2>
                <p>
                  Send the order number, a photo or just the idea — the studio reads
                  every message itself.
                </p>
                <p className="hc-help__time">
                  Typical reply: within 24 working hours, Monday to Saturday,
                  9:00 am – 6:00 pm IST.
                </p>
              </div>
              <div className="hc-help__actions">
                <Button
                  as="a"
                  href={CONTACT.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="primary"
                >
                  WhatsApp us
                </Button>
                <Button as="a" href={`mailto:${CONTACT.email}`} variant="outline">
                  Email the studio
                </Button>
                <Button as={Link} to={ROUTES.contact} variant="outline">
                  Contact page
                </Button>
              </div>
            </Card>
          </Reveal>

          <p className="hc-policy">
            <strong>Privacy &amp; terms, in short.</strong> We collect only what an
            order needs — name, contact details and address — and never sell it.
            Enquiry details are used only for the conversation you started, and you
            can ask us to delete them at any time by writing to{" "}
            <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>. Prices include GST
            unless a quote says otherwise; custom and bulk orders follow the signed
            spec sheet.
          </p>
        </Container>
      </section>
    </div>
  );
}
