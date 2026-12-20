import { useState, useMemo } from "react";
import { Link } from "react-router-dom";

import PageMeta from "../components/PageMeta.jsx";
import Button from "../components/ui/Button.jsx";
import Tag from "../components/ui/Tag.jsx";
import Container from "../components/ui/Container.jsx";
import Reveal from "../animations/Reveal.jsx";
import Newsletter from "../components/sections/Newsletter.jsx";
import JournalCard from "../components/common/JournalCard.jsx";
import { journalPath } from "../constants/routes.js";
import { useStorefrontData } from "../hooks/useAdminData.js";

export default function Journal() {
  const [selectedCategory, setSelectedCategory] = useState("All Stories");
  const [searchQuery, setSearchQuery] = useState("");
  const { journalPosts, journalCategories } = useStorefrontData();

  const featuredPost = useMemo(
    () => journalPosts.find((p) => p.featured) || journalPosts[0],
    [journalPosts]
  );

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return journalPosts.filter((post) => {
      const matchCategory =
        selectedCategory === "All Stories" || post.category === selectedCategory;
      const matchSearch =
        !q ||
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        (post.tags || []).some((t) => t.toLowerCase().includes(q));
      return matchCategory && matchSearch;
    });
  }, [journalPosts, selectedCategory, searchQuery]);

  return (
    <>
      <PageMeta
        title="The Journal — Craft Stories, Care & Color | WovenHaat"
        description="Essays, artisan interviews, color guides, and slow care tips from our handloom weaving clusters in Panipat, Bhujodi, and Kannur."
      />

      {/* ══════════════════════════════════
          HERO — full-width dark velvet band
      ══════════════════════════════════ */}
      <div className="jn-hero">
        <Container>
          <div className="jn-hero__inner">
            <Reveal>
              <div className="jn-hero__eyebrow">
                <span className="jn-hero__rule" aria-hidden="true"/>
                <span className="jn-hero__eyebrow-text">Journal</span>
                <span className="jn-hero__rule" aria-hidden="true"/>
              </div>
              <h1 className="jn-hero__title">
                The stories behind<br/>our craft
              </h1>
              <p className="jn-hero__sub">
                Explore insights, traditions and inspirations from the world of textiles.
              </p>
            </Reveal>
          </div>
        </Container>
      </div>

      {/* ══════════════════════════════════
          CONTENT — toolbar, featured, grid
      ══════════════════════════════════ */}
      <div className="jn-content">
        <Container>

          {/* Toolbar: categories + search */}
          <div className="jn-toolbar">
            <div className="jn-tabs" role="group" aria-label="Filter by category">
              {journalCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`jn-tab${selectedCategory === cat ? " is-active" : ""}`}
                  onClick={() => setSelectedCategory(cat)}
                  aria-pressed={selectedCategory === cat}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="jn-search">
              <svg className="jn-search__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="11" cy="11" r="8"/>
                <path d="M21 21l-4.35-4.35"/>
              </svg>
              <input
                type="search"
                className="jn-search__input"
                placeholder="Search craft stories, dyes…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search journal"
              />
              {searchQuery && (
                <button className="jn-search__clear" onClick={() => setSearchQuery("")} aria-label="Clear search" type="button">
                  ×
                </button>
              )}
            </div>
          </div>

          {/* Featured story */}
          {selectedCategory === "All Stories" && !searchQuery && featuredPost && (
            <Reveal>
              <article className="jn-featured" aria-label="Featured story">
                <div className="jn-featured__media">
                  <Link to={journalPath(featuredPost.slug)} tabIndex={-1} aria-hidden="true">
                    <img src={featuredPost.cover} alt={featuredPost.alt} className="jn-featured__img" />
                  </Link>
                  <span className="jn-featured__overlay-badge">Featured Story</span>
                </div>

                <div className="jn-featured__body">
                  <div className="jn-featured__meta-top">
                    <Tag tone="coral">{featuredPost.category}</Tag>
                    <span className="jn-featured__read-time">
                      Featured Article · {featuredPost.readMinutes} min read
                    </span>
                  </div>

                  <h2 className="jn-featured__title">
                    <Link to={journalPath(featuredPost.slug)}>{featuredPost.title}</Link>
                  </h2>

                  <p className="jn-featured__excerpt">{featuredPost.excerpt}</p>

                  <div className="jn-featured__divider" aria-hidden="true">
                    <span/><span className="jn-featured__divider-diamond">◆</span><span/>
                  </div>

                  <div className="jn-featured__foot">
                    <div className="jn-author-pill">
                      <div className="jn-author-pill__avatar-ring">
                        <img src={featuredPost.author.avatar} alt={featuredPost.author.name} className="jn-author-pill__avatar" />
                      </div>
                      <div className="jn-author-pill__info">
                        <p className="jn-author-pill__name">{featuredPost.author.name}</p>
                        <p className="jn-author-pill__sub">{featuredPost.date}</p>
                      </div>
                    </div>
                    <Button as={Link} to={journalPath(featuredPost.slug)} variant="primary" arrow>
                      Read Story
                    </Button>
                  </div>
                </div>
              </article>
            </Reveal>
          )}

          {/* Story grid / empty state */}
          {filteredPosts.length === 0 ? (
            <div className="jn-empty">
              <svg className="jn-empty__icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <circle cx="22" cy="22" r="14"/><path d="M32 32l8 8"/>
              </svg>
              <p className="jn-empty__text">
                No craft stories match{searchQuery && <> "<strong>{searchQuery}</strong>"</>}
                {selectedCategory !== "All Stories" && <> in <strong>{selectedCategory}</strong></>}.
              </p>
              <Button variant="outline" onClick={() => { setSelectedCategory("All Stories"); setSearchQuery(""); }}>
                Reset Filters
              </Button>
            </div>
          ) : (
            <>
              {(selectedCategory !== "All Stories" || searchQuery) && (
                <div className="jn-grid-header">
                  <span className="jn-grid-header__label">
                    {searchQuery ? `${filteredPosts.length} result${filteredPosts.length !== 1 ? "s" : ""} for "${searchQuery}"` : selectedCategory}
                  </span>
                  <span className="jn-grid-header__rule" aria-hidden="true"/>
                </div>
              )}
              <div className="jn-grid">
                {filteredPosts.map((post, idx) => (
                  <Reveal key={post.slug} delay={(idx % 3) * 0.08}>
                    <JournalCard post={post} />
                  </Reveal>
                ))}
              </div>
            </>
          )}

        </Container>
      </div>

      <Newsletter />
    </>
  );
}
