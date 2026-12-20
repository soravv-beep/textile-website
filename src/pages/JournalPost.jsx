import { useEffect, useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";

import PageMeta from "../components/PageMeta.jsx";
import Button from "../components/ui/Button.jsx";
import Tag from "../components/ui/Tag.jsx";
import Container from "../components/ui/Container.jsx";
import SectionHeading from "../components/ui/SectionHeading.jsx";
import ProductCard from "../components/product/ProductCard.jsx";
import Newsletter from "../components/sections/Newsletter.jsx";
import Reveal from "../animations/Reveal.jsx";
import { ROUTES, journalPath } from "../constants/routes.js";
import { JOURNAL_POSTS, JOURNAL_SWATCHES } from "../data/journalContent.js";
import { useShop } from "../context/shopContext.js";
import { useStorefrontData } from "../hooks/useAdminData.js";
import { ADMIN_KEYS } from "../services/adminStore.js";
import apiClient from "../services/apiClient.js";

const DEFAULT_AVATAR = JOURNAL_POSTS[0]?.author?.avatar || "";

function readJournalAdminStore() {
  try {
    const stored = localStorage.getItem(ADMIN_KEYS.journal);
    const raw = stored ? JSON.parse(stored) : null;
    return raw && raw.version === 1 ? raw : null;
  } catch {
    return null;
  }
}

function mergeJournalWithAdmin(apiList, adminList) {
  if (!apiList) return adminList;
  const raw = readJournalAdminStore();
  if (!raw) return apiList;

  const deleted = new Set((raw.deleted || []).map(String));
  const overridden = new Set(Object.keys(raw.overrides || {}));
  const additionSlugs = new Set(
    (raw.additions || []).map((entry) => entry?.slug).filter(Boolean)
  );
  const adminBySlug = new Map(adminList.map((p) => [p.slug, p]));

  const merged = apiList
    .map((p) => {
      const id = String(p.id ?? p.slug);
      if (deleted.has(p.slug) || deleted.has(id)) return null;
      if (overridden.has(p.slug) || overridden.has(id)) {
        return adminBySlug.get(p.slug) || null;
      }
      return p;
    })
    .filter(Boolean);

  const seenSlugs = new Set(merged.map((p) => p.slug));
  const additions = adminList.filter(
    (p) => additionSlugs.has(p.slug) && !seenSlugs.has(p.slug)
  );

  return [...additions, ...merged];
}

function normalizePost(raw, fallbackList = JOURNAL_POSTS) {
  if (!raw) return null;
  const fallback = fallbackList.find((p) => p.slug === raw.slug) || JOURNAL_POSTS.find((p) => p.slug === raw.slug);
  const sections = (Array.isArray(raw.sections) ? raw.sections : fallback?.sections || []).map(
    (s, idx) => ({
      ...s,
      id: s.id || `section-${idx + 1}`,
      paragraphs: Array.isArray(s.paragraphs) ? s.paragraphs : [],
    })
  );
  return {
    ...fallback,
    ...raw,
    to: raw.to || journalPath(raw.slug),
    alt: raw.alt || raw.title || "",
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    toc:
      Array.isArray(raw.toc) && raw.toc.length
        ? raw.toc
        : sections.map((s) => ({ id: s.id, title: s.heading })),
    sections,
    author: {
      name: raw.author?.name || fallback?.author?.name || "WovenHaat Studio",
      role: raw.author?.role || fallback?.author?.role || "Editorial",
      avatar: raw.author?.avatar || fallback?.author?.avatar || DEFAULT_AVATAR,
    },
  };
}

export default function JournalPost() {
  const { slug } = useParams();
  const { products, wishlist, cardHandlers } = useShop();
  const [copiedLink, setCopiedLink] = useState(false);
  const { journalPosts: adminPosts } = useStorefrontData();
  const [apiPosts, setApiPosts] = useState(null);
  const [fetchedPost, setFetchedPost] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setFetchedPost(null);

    Promise.allSettled([
      apiClient.get("/journal"),
      slug ? apiClient.get(`/journal/${encodeURIComponent(slug)}`) : Promise.resolve(null),
    ]).then(([allRes, singleRes]) => {
      if (cancelled) return;
      if (allRes.status === "fulfilled" && Array.isArray(allRes.value?.posts) && allRes.value.posts.length > 0) {
        setApiPosts(allRes.value.posts.map((p) => normalizePost(p, adminPosts)).filter(Boolean));
      }
      if (singleRes.status === "fulfilled" && singleRes.value?.post) {
        setFetchedPost(normalizePost(singleRes.value.post, adminPosts));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps

  const posts = useMemo(
    () => mergeJournalWithAdmin(apiPosts, adminPosts),
    [apiPosts, adminPosts]
  );

  const currentIndex = useMemo(
    () => posts.findIndex((p) => p.slug === slug),
    [posts, slug]
  );

  const adminRaw = readJournalAdminStore();
  const slugOverridden =
    adminRaw &&
    (Object.prototype.hasOwnProperty.call(adminRaw.overrides || {}, slug) ||
      (adminRaw.deleted || []).map(String).includes(slug));

  const post =
    currentIndex !== -1
      ? slugOverridden
        ? posts[currentIndex]
        : fetchedPost || posts[currentIndex]
      : slugOverridden
        ? null
        : fetchedPost;

  const prevPost = currentIndex > 0 ? posts[currentIndex - 1] : null;
  const nextPost = currentIndex >= 0 && currentIndex < posts.length - 1 ? posts[currentIndex + 1] : null;

  // Linked related products - use live products, adapted for ProductCard
  const relatedProducts = useMemo(() => {
    const mockToRealProductMap = {
      "wh-001": 1,
      "wh-002": 19,
      "wh-003": 9,
      "wh-004": 4,
      "wh-005": 16,
      "wh-006": 5,
      "wh-007": 22,
      "wh-008": 25,
    };
    const adaptProductForCard = (product) => ({
      id: product.id,
      slug: product.slug,
      name: product.name,
      images: [product.image, product.altImage].filter(Boolean),
      price: product.price,
      compareAtPrice: product.oldPrice,
      saleEndsAt: undefined,
      badge: product.badge ? { label: product.badge } : undefined,
      ecoLabel: product.fabric?.material === "Wool" ? "Handloom" : product.fabric?.material === "Linen" ? "GOTS Certified" : "Handcrafted",
      meta: `${product.sizes?.[0] || ""} · ${product.material}`.trim(),
      inStock: (product.stock ?? 1) > 0,
      isWishlisted: wishlist.has(product.id),
      rating: product.rating,
      reviewCount: product.reviews,
    });

    if (!post?.productIds?.length) return products.slice(0, 3).map(adaptProductForCard);
    const productById = new Map(products.map((p) => [String(p.id), p]));
    const productBySlug = new Map(products.map((p) => [p.slug, p]));
    const matched = post.productIds
      .map((pid) => productBySlug.get(pid) || productById.get(String(mockToRealProductMap[pid] ?? pid)))
      .filter(Boolean);
    return matched.length ? matched.map(adaptProductForCard) : products.slice(0, 3).map(adaptProductForCard);
  }, [post, products, wishlist]);

  const handleCopy = () => {
    navigator.clipboard?.writeText?.(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2200);
  };

  const handleWhatsAppShare = () => {
    const text = encodeURIComponent(`Read "${post.title}" on WovenHaat Journal:\n${window.location.href}`);
    window.open(`https://wa.me/?text=${text}`, "_blank");
  };

  if (!post) {
    return (
      <Container>
        <div style={{ textAlign: "center", padding: "96px var(--sp-4)" }}>
          <h1>Story not found</h1>
          <Button as={Link} to={ROUTES.journal} variant="primary">Return to Journal</Button>
        </div>
      </Container>
    );
  }

  return (
    <>
      <PageMeta
        title={`${post.title} | WovenHaat Journal`}
        description={post.excerpt}
        image={post.cover}
      />

      <div className="post-page-wrap">

        {/* ══════════════════════════════════════
            EDITORIAL HERO — full-width burgundy
            with textile image + title overlay
        ══════════════════════════════════════ */}
        <div className="post-hero-banner">
          {/* Background: post cover image */}
          <img
            src={post.cover}
            alt={post.alt}
            className="post-hero-banner__bg"
          />
          {/* Deep burgundy overlay for readability */}
          <div className="post-hero-banner__overlay" />

          {/* Gold leaf ornament — right side */}
          <svg className="post-hero-banner__ornament" aria-hidden="true" viewBox="0 0 120 220" fill="none">
            <path d="M60 210 C60 210 10 155 10 95 C10 45 32 10 60 10 C88 10 110 45 110 95 C110 155 60 210 60 210Z" fill="rgba(192,143,74,0.15)"/>
            <path d="M60 210 L60 10" stroke="rgba(192,143,74,0.3)" strokeWidth="1.5"/>
            <path d="M60 50 C38 62 18 78 10 95" stroke="rgba(192,143,74,0.2)" strokeWidth="1"/>
            <path d="M60 85 C40 95 24 108 15 122" stroke="rgba(192,143,74,0.18)" strokeWidth="1"/>
            <path d="M60 50 C82 62 102 78 110 95" stroke="rgba(192,143,74,0.2)" strokeWidth="1"/>
            <path d="M60 85 C80 95 96 108 105 122" stroke="rgba(192,143,74,0.18)" strokeWidth="1"/>
          </svg>

          {/* Content */}
          <Container>
            <div className="post-hero-banner__inner">
              {/* Breadcrumb */}
              <nav className="post-hero-banner__breadcrumb" aria-label="Breadcrumb">
                <Link to={ROUTES.home}>Home</Link>
                <span aria-hidden="true">›</span>
                <Link to={ROUTES.journal}>Journal</Link>
                <span aria-hidden="true">›</span>
                <span>{post.category}</span>
              </nav>

              {/* Category badge */}
              <div className="post-hero-banner__badge-row">
                <Tag tone="coral">{post.category}</Tag>
                <span className="post-hero-banner__read-time">
                  {post.readMinutes} min read
                </span>
              </div>

              {/* Title */}
              <h1 className="post-hero-banner__title">{post.title}</h1>

              {/* Excerpt */}
              <p className="post-hero-banner__excerpt">{post.excerpt}</p>

              {/* Author strip */}
              <div className="post-hero-banner__author">
                <div className="post-author-ring">
                  <img
                    src={post.author.avatar}
                    alt={post.author.name}
                    className="post-author-ring__img"
                  />
                </div>
                <div className="post-author-ring__info">
                  <span className="post-author-ring__name">{post.author.name}</span>
                  <span className="post-author-ring__meta">
                    {post.author.role} &nbsp;·&nbsp; {post.date}
                  </span>
                </div>

                {/* Share buttons */}
                <div className="post-hero-banner__share">
                  <button type="button" className="post-share-btn" onClick={handleWhatsAppShare} aria-label="Share on WhatsApp">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
                      <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0012.04 2z"/>
                    </svg>
                    Share
                  </button>
                  <button type="button" className="post-share-btn" onClick={handleCopy} aria-label="Copy link">
                    {copiedLink ? "✓ Copied" : "Copy Link"}
                  </button>
                </div>
              </div>
            </div>
          </Container>
        </div>

        {/* ══════════════════════════════════════
            ARTICLE CONTENT — cream surface
        ══════════════════════════════════════ */}
        <div className="post-content-wrap">
          <Container>
            <div className="post-layout">

              {/* ── TOC Sidebar ── */}
              {post.toc && post.toc.length > 0 && (
                <aside className="post-toc-aside" aria-label="Table of contents">
                  <div className="post-toc">
                    <div className="post-toc__eyebrow">In This Story</div>
                    <ul className="post-toc__list">
                      {post.toc.map((item) => (
                        <li key={item.id} className="post-toc__item">
                          <a href={`#${item.id}`} className="post-toc__link">
                            <span className="post-toc__dot" aria-hidden="true"/>
                            {item.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                    {/* Decorative textile pattern at bottom of TOC */}
                    <div className="post-toc__footer">
                      <img src="/craft-story-carpets.jpg" alt="" aria-hidden="true" className="post-toc__footer-img"/>
                      <div className="post-toc__footer-label">Explore Our Colour Stories</div>
                      <Link to={ROUTES.shop} className="post-toc__footer-link">Browse Collection →</Link>
                    </div>
                  </div>
                </aside>
              )}

              {/* ── Article Body ── */}
              <main className="post-body">
                {post.sections?.map((section) => (
                  <section key={section.id} id={section.id} className="post-section">
                    <h2 className="post-section__heading">{section.heading}</h2>

                    {section.paragraphs.map((p, pIdx) => (
                      <p key={pIdx} className="post-section__para">{p}</p>
                    ))}

                    {section.quote && (
                      <blockquote className="post-quote">
                        <span className="post-quote__mark" aria-hidden="true">"</span>
                        <p className="post-quote__text">{section.quote}</p>
                        {section.quoteAuthor && (
                          <cite className="post-quote__author">— {section.quoteAuthor}</cite>
                        )}
                      </blockquote>
                    )}

                    {section.image && (
                      <figure className="post-figure">
                        <img
                          src={section.image}
                          alt={section.imageCaption || section.heading}
                          className="post-figure__img"
                          loading="lazy"
                        />
                        {section.imageCaption && (
                          <figcaption className="post-figure__caption">{section.imageCaption}</figcaption>
                        )}
                      </figure>
                    )}
                  </section>
                ))}

                {/* DMC Colour Palette */}
                <div className="post-swatches-box">
                  <div className="post-swatches-box__head">
                    <h3 className="post-swatches-box__title">Heritage DMC Colour Palette</h3>
                    <Tag tone="tan">Craft Standard</Tag>
                  </div>
                  <p className="post-swatches-box__sub">
                    Our natural dyeing vats calibrate yarn skeins against these six foundational hues:
                  </p>
                  <div className="post-swatches-grid">
                    {(post.swatches || JOURNAL_SWATCHES).map((swatch) => (
                      <div key={swatch.code} className="post-swatch-item">
                        <div className="post-swatch-chip" style={{ backgroundColor: swatch.hex }}/>
                        <div className="post-swatch-meta">
                          <span className="post-swatch-code">{swatch.code}</span>
                          <span className="post-swatch-name">{swatch.name}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Author Bio */}
                <div className="post-author-box">
                  <img src={post.author.avatar} alt={post.author.name} className="post-author-box__avatar"/>
                  <div className="post-author-box__body">
                    <div className="post-author-box__label">About the Author</div>
                    <h3 className="post-author-box__name">{post.author.name}</h3>
                    <div className="post-author-box__role">{post.author.role}</div>
                    <p className="post-author-box__bio">
                      Leading textile research and artisan cluster collaborations at WovenHaat.
                      Passionate about reviving indigenous pit-loom techniques and zero-chemical dye formulations.
                    </p>
                  </div>
                </div>

                {/* Prev / Next nav */}
                <div className="post-nav">
                  {prevPost ? (
                    <Link to={journalPath(prevPost.slug)} className="post-nav-card post-nav-card--prev">
                      <span className="post-nav-card__dir">← Previous Story</span>
                      <span className="post-nav-card__title">{prevPost.title}</span>
                    </Link>
                  ) : <div />}
                  {nextPost ? (
                    <Link to={journalPath(nextPost.slug)} className="post-nav-card post-nav-card--next">
                      <span className="post-nav-card__dir">Next Story →</span>
                      <span className="post-nav-card__title">{nextPost.title}</span>
                    </Link>
                  ) : <div />}
                </div>
              </main>

            </div>
          </Container>
        </div>

        {/* ══════════════════════════════════════
            SHOP THE STORY
        ══════════════════════════════════════ */}
        <section className="post-shop-section">
          <Container>
            <Reveal>
              <SectionHeading
                label="Shop The Story"
                title="Handcrafted Pieces Featured Here"
                subtitle="Every design mentioned in this article is woven by hand in our certified artisan clusters."
              />
            </Reveal>
            <div className="post-shop-grid">
              {relatedProducts.map((prod) => (
                <ProductCard
                  key={prod.id}
                  id={prod.id}
                  slug={prod.slug}
                  name={prod.name}
                  images={prod.images}
                  price={prod.price}
                  compareAtPrice={prod.compareAtPrice}
                  saleEndsAt={prod.saleEndsAt}
                  badge={prod.badge}
                  ecoLabel={prod.ecoLabel}
                  meta={prod.meta}
                  inStock={prod.inStock}
                  isWishlisted={prod.isWishlisted}
                  {...cardHandlers}
                />
              ))}
            </div>
          </Container>
        </section>

        <Newsletter />

      </div>{/* end post-page-wrap */}
    </>
  );
}
