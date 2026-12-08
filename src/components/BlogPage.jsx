import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { BLOG_CATEGORIES, BLOG_POSTS } from "../data/blogPosts.js";
import { getPublishedBlogs, recordBlogRead } from "../services/blogService.js";
import { PublicFooter, PublicHeader } from "./PublicLayout.jsx";
import "./LandingPage.css";
import "./BlogPage.css";

const BLOG_INDEX_TERMS = [
  { ar: "التزكية", en: "At-Tazkiyah", sub: "Soul Purification", top: "100px", left: "2.5%", deg: "-2deg", type: "emerald" },
  { ar: "القلب", en: "Al-Qalb", sub: "The Spiritual Heart", top: "112px", right: "2.5%", deg: "2deg" },
  { ar: "السكينة", en: "As-Sakīnah", sub: "Divine Tranquility", top: "325px", left: "2.5%", deg: "-2deg", type: "gold" },
  { ar: "المحاسبة", en: "Al-Muḥāsabah", sub: "Mindful Self-Reckoning", top: "338px", right: "2.5%", deg: "2.5deg", type: "emerald" },
  { ar: "المراقبة", en: "Al-Murāqabah", sub: "Constant Divine Presence", top: "590px", right: "1.5%", deg: "2deg", wideOnly: true },
  { ar: "الفطرة", en: "Al-Fiṭrah", sub: "Primordial Pure State", top: "760px", left: "1.5%", deg: "-2deg", type: "gold", wideOnly: true },
  { ar: "الإخلاص", en: "Al-Ikhlāṣ", sub: "Purity of Intention", bottom: "510px", left: "16%", deg: "-2deg", type: "gold" },
  { ar: "التوكل", en: "At-Tawakkul", sub: "Sacred Reliance on Allah", bottom: "506px", right: "16%", deg: "2deg", type: "emerald" },
];

const BLOG_ARTICLE_TERMS = [
  { ar: "التزكية", en: "At-Tazkiyah", sub: "Soul Purification", top: "120px", left: "2.2%", deg: "-2deg", type: "emerald" },
  { ar: "القلب", en: "Al-Qalb", sub: "The Spiritual Heart", top: "190px", right: "2.2%", deg: "2deg" },
  { ar: "السكينة", en: "As-Sakīnah", sub: "Divine Tranquility", top: "520px", left: "2.2%", deg: "-2deg", type: "gold" },
  { ar: "المحاسبة", en: "Al-Muḥāsabah", sub: "Mindful Self-Reckoning", top: "620px", right: "2.2%", deg: "2.5deg", type: "emerald" },
  { ar: "الإخلاص", en: "Al-Ikhlāṣ", sub: "Purity of Intention", bottom: "570px", left: "2.2%", deg: "-2deg", type: "gold" },
  { ar: "التوكل", en: "At-Tawakkul", sub: "Sacred Reliance on Allah", bottom: "525px", right: "2.2%", deg: "2deg", type: "emerald" },
];

function BlogWatermarkLayer({ terms }) {
  return (
    <div className="landing-bg-terms blog-bg-terms" aria-hidden="true">
      {terms.map((term) => (
        <div
          key={term.en}
          className={`landing-term-item ${term.type || ""}${term.wideOnly ? " blog-term-wide" : ""}`}
          style={{
            top: term.top || "auto",
            bottom: term.bottom || "auto",
            left: term.left || "auto",
            right: term.right || "auto",
            transform: `rotate(${term.deg || "0deg"})`,
          }}
        >
          <span className="ar">{term.ar}</span>
          <span className="en">{term.en}</span>
          <span className="sub">{term.sub}</span>
        </div>
      ))}
    </div>
  );
}

function BlogHeader() {
  return <PublicHeader />;
}

function BlogFooter() {
  return <PublicFooter />;
}

function BlogPage({ user = null }) {
  const { slug } = useParams();
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [posts, setPosts] = useState(BLOG_POSTS);

  useEffect(() => {
    let active = true;
    getPublishedBlogs().then((loaded) => {
      if (active && Array.isArray(loaded) && loaded.length > 0) {
        setPosts(loaded);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user?.uid || !slug) return;
    const matched = posts.find((p) => p.slug === slug);
    if (matched) {
      recordBlogRead(user.uid, matched);
    }
  }, [user?.uid, slug, posts]);

  if (slug) {
    const post = posts.find((p) => p.slug === slug);

    if (!post) {
      return (
        <main className="blog-page">
          <BlogHeader />
          <div className="blog-article-wrap" style={{ textAlign: "center" }}>
            <h1>Essay not found</h1>
            <p style={{ color: "#31493b", marginBottom: 24 }}>
              The essay you are looking for is not available.
            </p>
            <Link className="blog-back-link" to="/blog">
              ← Back to Tazkiyah Journal
            </Link>
          </div>
          <BlogFooter />
        </main>
      );
    }

    return (
      <main className="blog-page">
        <BlogWatermarkLayer terms={BLOG_ARTICLE_TERMS} />
        <BlogHeader />
        <article className="blog-article-wrap">
          <Link className="blog-back-link" to="/blog">
            ← Back to all essays
          </Link>

          <div className="blog-article-card">
            <div className="blog-article-header">
              <span className="blog-category-tag">{post.category}</span>
              <div className="blog-card-arabic" style={{ marginTop: 14 }} dir="rtl" lang="ar">
                {post.arabicTitle}
              </div>
              <h1>{post.title}</h1>
              <div className="blog-article-byline">
                <span>{post.author}</span>
                <span>·</span>
                <span>{post.date}</span>
                <span>·</span>
                <span>{post.readTime}</span>
              </div>
            </div>

            {post.keyTakeaways?.length > 0 && (
              <div className="blog-takeaways">
                <strong>Key Takeaways</strong>
                <ul>
                  {post.keyTakeaways.map((point, idx) => (
                    <li key={idx}>{point}</li>
                  ))}
                </ul>
              </div>
            )}

            {post.sections.map((sec, idx) => (
              <section key={idx} className="blog-section">
                <h2>{sec.heading}</h2>
                {sec.quote && (
                  <div className="blog-quote-box">
                    {sec.quote.arabic && (
                      <p className="blog-quote-arabic" dir="rtl" lang="ar">
                        {sec.quote.arabic}
                      </p>
                    )}
                    <p className="blog-quote-text">{sec.quote.text}</p>
                    <span className="blog-quote-source">{sec.quote.source}</span>
                  </div>
                )}
                {sec.body.map((para, pIdx) => (
                  <p key={pIdx}>{para}</p>
                ))}
              </section>
            ))}

            <div className="blog-article-cta">
              <h3>Practice daily Muḥāsabah with QalbSense</h3>
              <p>
                Turn these timeless principles of Tazkiyat an-Nafs into a gentle, private daily habit grounded in the Qur’an and Sunnah.
              </p>
              <Link className="landing-button landing-button-light" to="/waitlist">
                Join the Waitlist <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        </article>
        <BlogFooter />
      </main>
    );
  }

  const filteredPosts =
    selectedCategory === "All"
      ? posts
      : posts.filter((p) => p.category === selectedCategory);

  return (
    <main className="blog-page">
      <BlogWatermarkLayer terms={BLOG_INDEX_TERMS} />
      <BlogHeader />

      <section className="blog-hero">
        <div className="blog-arabic-motif" dir="rtl" lang="ar">
          التزكية والمعرفة
        </div>
        <span className="landing-section-kicker">Tazkiyah Journal · Educational Library</span>
        <h1>
          Exploring <em>Tazkiyat an-Nafs</em> &amp; the Islamic Intellectual Tradition
        </h1>
        <p>
          Explore insights from the Qur’an, authentic Sunnah, and classical Muslim scholarship on the soul, heart, and human condition, presented for the contemporary Muslim.
        </p>
      </section>

      <div className="blog-filters" role="tablist" aria-label="Blog categories">
        {BLOG_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`blog-filter-pill${selectedCategory === cat ? " active" : ""}`}
            onClick={() => setSelectedCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      <section className="blog-grid">
        {filteredPosts.map((post) => (
          <article key={post.slug} className="blog-card">
            <div className="blog-card-top">
              <span className="blog-category-tag">{post.category}</span>
              <span className="blog-meta-time">{post.readTime}</span>
            </div>
            <div className="blog-card-arabic" dir="rtl" lang="ar">
              {post.arabicTitle}
            </div>
            <h2>{post.title}</h2>
            <p>{post.excerpt}</p>
            <Link className="blog-read-link" to={`/blog/${post.slug}`}>
              Read Essay <span aria-hidden="true">→</span>
            </Link>
          </article>
        ))}
      </section>

      <BlogFooter />
    </main>
  );
}

export default BlogPage;
