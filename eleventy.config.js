export default function (eleventyConfig) {
  // EMERGENCY SWITCH: temporarily pause all Amazon shopping, keep underlying assets.
  // Restore only after the account status and links have been reviewed.
  const shopPaused = true;
  eleventyConfig.addGlobalData("shopPaused", shopPaused);
  if (shopPaused) {
    const pausedShopPage = "<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>Shopping Section Retired | The Pixie Packed Family</title>\n<meta name=\"robots\" content=\"noindex,follow\"><meta name=\"description\" content=\"Our shopping section has been retired. Explore Disney tips and free guides.\">\n<style>*,*:before,*:after{box-sizing:border-box}body{margin:0;background:#fff8f3;color:#26364a;font:16px/1.65 system-ui,-apple-system,sans-serif}header{background:#073b74;color:white;padding:23px 18px;text-align:center;font-weight:800;font-size:1.2rem}main{max-width:700px;margin:9vh auto 4rem;padding:30px 24px;text-align:center}h1{color:#073b74;font-size:clamp(1.7rem,5vw,2.5rem);line-height:1.2}p{max-width:530px;margin:16px auto 24px}a{display:inline-block;margin:6px;padding:12px 20px;background:#073b74;color:white;text-decoration:none;border-radius:12px;font-weight:700}a.secondary{background:#ed1676}footer{text-align:center;color:#526173;padding:10px 20px 30px;font-size:.9rem}</style>\n</head><body><header>The Pixie Packed Family ✨</header>\n<main><h1>The shopping section has closed</h1><p>Thanks for visiting! I've retired the shopping section to focus on Disney vacation tips, articles, and free planning guides. I hope those resources help make your next visit a little more magical.</p>\n<a href=\"/index.html\">Visit the Homepage</a><a class=\"secondary\" href=\"/blog.html\">Read Disney Planning Tips</a><a href=\"/index.html#guides\">Explore Free Guides</a></main>\n<footer>Helping families pack less stress &amp; more pixie dust ✨</footer></body></html>";
    eleventyConfig.addTransform("pauseShopAndAffiliateLinks", function (content, outputPath) {
      if (typeof content !== "string" || !outputPath || !outputPath.endsWith(".html")) return content;
      // Shop templates all include the shared subscription banner stylesheet.
      if (content.includes(".tppf-programs {")) return pausedShopPage;
      // Remove active Amazon shopping anchors from other rendered pages.
      return content.replace(
        /<a\b[^>]*\bhref\s*=\s*(["'])https?:\/\/(?:www\.)?(?:amazon\.[a-z.]+|amzn\.to|link\.amazon(?:\.com)?|a\.co)\/[^"']*\1[^>]*>[\s\S]*?<\/a>/gi,
        '<span class="tppf-paused-link">Former shopping link unavailable</span>'
      );
    });
  }
  // Shared Shop subscriptions: only render enabled entries with valid HTTPS links.
  // Sort order is managed centrally in Sveltia; this never alters product taxonomy.
  eleventyConfig.addFilter("activeShopSubscriptions", function (settings) {
    if (!settings || settings.enabled !== true || !Array.isArray(settings.programs)) return [];
    return settings.programs
      .filter((p) => p && p.enabled === true && p.label &&
        typeof p.affiliate_url === "string" && /^https:\/\/[^\s]+$/i.test(p.affiliate_url))
      .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
  });

  // Checkpoint 4.1: only .njk and .md are template formats Eleventy will
  // process. Every existing hand-authored .html/.htm page is excluded via
  // .eleventyignore and handled below as an explicit passthrough copy
  // instead -- this removes any ambiguity about Eleventy reinterpreting
  // production content.
  eleventyConfig.setTemplateFormats(["njk", "md"]);

  // --- Explicit passthrough copy: every existing production asset -------
  eleventyConfig.addPassthroughCopy("photos");
  eleventyConfig.addPassthroughCopy("guides");
  eleventyConfig.addPassthroughCopy("blog-uploads");
  eleventyConfig.addPassthroughCopy("CNAME");
  eleventyConfig.addPassthroughCopy("tiktokA25lOb74PxvKuJSdbTNrOnAeDo7jNl2p.txt");
  eleventyConfig.addPassthroughCopy("admin");

  // --- CMS content collections --------------------------------------------
  // Backpacks: published products whose category is specifically "backpacks".
  // Left exactly as-is -- Backpacks is the production-proven reference and
  // is not being refactored onto the shared layout in this rollout.
  // --- Taxonomy validation ---------------------------------------------
  // Runs on every build. Hard-fails (stops the build) if any published
  // Product references a Category or Subgroup slug that doesn't exist in
  // the taxonomy, or a Subgroup whose parent Category doesn't match the
  // Product's own Category -- these are genuine data errors. Inactive
  // (but existing) taxonomy references only produce a visible warning
  // and do not fail the build -- retiring a Category/Subgroup must never
  // break a deployment or hide already-published products.
  eleventyConfig.addCollection("taxonomyValidation", function (collectionApi) {
    const categories = collectionApi.getFilteredByGlob("content/taxonomy/categories/*.md").map((i) => i.data);
    const subgroups = collectionApi.getFilteredByGlob("content/taxonomy/subgroups/*.md").map((i) => i.data);
    const themes = collectionApi.getFilteredByGlob("content/taxonomy/themes/*.md").map((i) => i.data);
    const products = collectionApi.getFilteredByGlob("content/products/*.md")
      .map((i) => i.data)
      .filter((p) => p.status === "published");
    const looks = collectionApi.getFilteredByGlob("content/looks/*.md")
      .map((i) => i.data)
      .filter((l) => l.status === "published");

    const categoryBySlug = new Map(categories.map((c) => [c.slug, c]));
    const subgroupBySlug = new Map(subgroups.map((s) => [s.slug, s]));
    const themeBySlug = new Map(themes.map((t) => [t.slug, t]));

    const errors = [];
    const warnings = [];

    for (const p of products) {
      const cat = categoryBySlug.get(p.category);
      if (!cat) {
        errors.push(`Product "${p.name}" references unknown Category "${p.category}".`);
      } else if (cat.active === false) {
        warnings.push(`Product "${p.name}" references inactive Category "${p.category}" (${cat.label}).`);
      }

      if (p.subgroup) {
        const sg = subgroupBySlug.get(p.subgroup);
        if (!sg) {
          errors.push(`Product "${p.name}" references unknown Subgroup "${p.subgroup}".`);
        } else {
          if (sg.category !== p.category) {
            errors.push(`Product "${p.name}" has Subgroup "${p.subgroup}" whose parent Category ` +
              `"${sg.category}" does not match the Product's own Category "${p.category}".`);
          }
          if (sg.active === false) {
            warnings.push(`Product "${p.name}" references inactive Subgroup "${p.subgroup}" (${sg.label}).`);
          }
        }
      }
    }

    // Looks can publish to one of two website destinations. Legacy Looks
    // created before this field existed are intentionally treated as
    // disney-collections so the migration does not move or hide any
    // existing content. Shop Disney Collections Looks require a Theme;
    // Mix • Match • Reuse Looks do not.
    const validLookDestinations = new Set(["disney-collections", "mix-match-reuse"]);
    for (const l of looks) {
      const destination = l.destination || "disney-collections";
      if (!validLookDestinations.has(destination)) {
        errors.push(`Look "${l.title}" references unknown Website Destination "${destination}".`);
        continue;
      }

      if (destination === "disney-collections") {
        if (!l.theme) {
          errors.push(`Look "${l.title}" has no Theme assigned for Shop Disney Collections.`);
        } else {
          const theme = themeBySlug.get(l.theme);
          if (!theme) {
            errors.push(`Look "${l.title}" references unknown Theme "${l.theme}".`);
          } else if (theme.active === false) {
            warnings.push(`Look "${l.title}" references inactive Theme "${l.theme}" (${theme.label}).`);
          }
        }
      } else if (l.theme) {
        const theme = themeBySlug.get(l.theme);
        if (!theme) {
          errors.push('Look "' + l.title + '" references unknown Theme "' + l.theme + '".');
        } else if (theme.active === false) {
          warnings.push('Look "' + l.title + '" references inactive Theme "' + l.theme + '" (' + theme.label + ').');
        }
      }

      for (const item of (l.items || [])) {
        const itemCategories = Array.isArray(item.shop_categories)
          ? item.shop_categories
          : (item.shop_categories ? [item.shop_categories] : []);
        const itemSubgroups = Array.isArray(item.shop_subgroups)
          ? item.shop_subgroups
          : (item.shop_subgroups ? [item.shop_subgroups] : []);

        if (!itemCategories.length && !itemSubgroups.length) continue;

        if (!itemCategories.length && itemSubgroups.length) {
          errors.push('Look "' + l.title + '" item "' + item.label + '" has Shop Subgroups but no Shop Category.');
        }
        if (itemCategories.length && !item.shop_image) {
          errors.push('Look "' + l.title + '" item "' + item.label + '" is assigned to a Shop Category but has no Product Image.');
        }
        if (itemCategories.length && !item.shop_image_alt) {
          errors.push('Look "' + l.title + '" item "' + item.label + '" is assigned to a Shop Category but has no Product Image Alt Text.');
        }

        for (const categorySlug of itemCategories) {
          const cat = categoryBySlug.get(categorySlug);
          if (!cat) {
            errors.push('Look "' + l.title + '" item "' + item.label + '" references unknown Shop Category "' + categorySlug + '".');
            continue;
          }
          if (cat.active === false) {
            warnings.push('Look "' + l.title + '" item "' + item.label + '" references inactive Shop Category "' + categorySlug + '" (' + cat.label + ').');
          }

          const categorySubgroups = subgroups.filter((sg) => sg.category === categorySlug && sg.active !== false);
          if (categorySubgroups.length && !itemSubgroups.some((slug) => categorySubgroups.some((sg) => sg.slug === slug))) {
            errors.push('Look "' + l.title + '" item "' + item.label + '" is assigned to Shop Category "' + categorySlug + '" but no matching Shop Subgroup was selected.');
          }
        }

        for (const subgroupSlug of itemSubgroups) {
          const sg = subgroupBySlug.get(subgroupSlug);
          if (!sg) {
            errors.push('Look "' + l.title + '" item "' + item.label + '" references unknown Shop Subgroup "' + subgroupSlug + '".');
            continue;
          }
          if (!itemCategories.includes(sg.category)) {
            errors.push('Look "' + l.title + '" item "' + item.label + '" has Shop Subgroup "' + subgroupSlug + '" whose parent Category "' + sg.category + '" is not selected for that item.');
          }
          if (sg.active === false) {
            warnings.push('Look "' + l.title + '" item "' + item.label + '" references inactive Shop Subgroup "' + subgroupSlug + '" (' + sg.label + ').');
          }
        }
      }
    }
    // Category-level validation: unlike the reference checks above, which
    // verify Products/Looks point at something real, these checks verify
    // each Category record is internally complete and non-conflicting on
    // its own. This is what would have caught the Resort Essentials
    // incident -- a Category with a fully valid, correctly-referenced
    // Product relationship, but no permalink of its own, so it built
    // successfully yet was unreachable on the public site.
    const groups = collectionApi.getFilteredByGlob("content/taxonomy/groups/*.md").map((i) => i.data);
    const groupBySlug = new Map(groups.map((g) => [g.slug, g]));

    const publishedCountByCategory = new Map();
    for (const p of products) {
      publishedCountByCategory.set(p.category, (publishedCountByCategory.get(p.category) || 0) + 1);
    }

    const categorySlugSeen = new Map();
    const categoryPermalinkSeen = new Map();

    for (const c of categories) {
      if (c.active) {
        if (!groupBySlug.has(c.group)) {
          errors.push(`Category "${c.label}" (${c.slug}) references unknown Group "${c.group}".`);
        }

        const publishedCount = publishedCountByCategory.get(c.slug) || 0;
        if (publishedCount > 0 && !c.permalink_path) {
          errors.push(`Category "${c.label}" (${c.slug}) has ${publishedCount} published Product(s) ` +
            `but no permalink_path set -- it would be unreachable on the public site. An active ` +
            `Category with zero published Products may still have a blank permalink_path while it ` +
            `is being built out.`);
        }
      }

      // Duplicate slug/permalink checks apply regardless of active state --
      // a retired Category still occupies its slug/permalink, and a
      // collision is a structural problem either way. Scoped strictly to
      // Category-to-Category comparisons only; never compared against any
      // hardcoded template permalink (e.g. the backpacks dedicated-template
      // page, which intentionally shares its URL with a Category record
      // that the generic Category-page mechanism deliberately skips).
      if (c.slug) {
        if (categorySlugSeen.has(c.slug)) {
          errors.push(`Duplicate Category slug "${c.slug}" -- used by both ` +
            `"${categorySlugSeen.get(c.slug)}" and "${c.label}".`);
        } else {
          categorySlugSeen.set(c.slug, c.label);
        }
      }

      if (c.permalink_path) {
        if (categoryPermalinkSeen.has(c.permalink_path)) {
          errors.push(`Duplicate Category permalink_path "${c.permalink_path}" -- used by both ` +
            `"${categoryPermalinkSeen.get(c.permalink_path)}" and "${c.label}".`);
        } else {
          categoryPermalinkSeen.set(c.permalink_path, c.label);
        }
      }
    }

    if (warnings.length) {
      console.warn("\n\u26A0\uFE0F  Taxonomy warnings (build continues):");
      warnings.forEach((w) => console.warn("  - " + w));
    }
    if (errors.length) {
      throw new Error(
        "Taxonomy validation failed -- build stopped:\n" +
        errors.map((e) => "  - " + e).join("\n")
      );
    }
    return { errors, warnings, checkedProducts: products.length, checkedLooks: looks.length, checkedCategories: categories.length };
  });

  eleventyConfig.addCollection("backpackProducts", function (collectionApi) {
    return collectionApi.getFilteredByGlob("content/products/*.md")
      .map((item) => item.data)
      .filter((p) => p.status === "published" && p.category === "backpacks")
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  });

  // Taxonomy-driven Shop hub. Resolves active Groups (Groups -> Categories ->
  // Products) into card-ready data: label/description/URL come straight from
  // the CMS-editable Group taxonomy file; the card image is derived
  // deterministically from the Group's first active Category (by order),
  // then that Category's first published Product (by order) -- Vanessa can
  // change the featured image seasonally just by reordering, no separate
  // image field to maintain. A Group whose first Category/Product/image
  // can't be resolved this way gets cardImage: null and is omitted from the
  // Shop hub grid (never rendered broken) -- its own landing page still
  // generates via dynamicGroupPages below.
  //
  // Dedicated Groups already have their own hand-built templates/pages and
  // keep them exactly as they are. They're excluded from the generic
  // group-page.njk pagination target (dynamicGroupPages) so we never generate
  // a duplicate page for them, but they're still included in shopGroups so
  // their Shop hub card and display order are taxonomy-driven like every
  // other Group.
  const DEDICATED_GROUP_TEMPLATES = ["accessories", "apparel", "sun-travel", "disney-collections", "holidays"];

  function resolveShopGroups(collectionApi) {
    const groups = collectionApi.getFilteredByGlob("content/taxonomy/groups/*.md")
      .map((item) => item.data)
      .filter((g) => g.active)
      .sort((a, b) => (a.order || 0) - (b.order || 0));

    const categories = collectionApi.getFilteredByGlob("content/taxonomy/categories/*.md")
      .map((item) => item.data)
      .filter((c) => c.active);

    const products = collectionApi.getFilteredByGlob("content/products/*.md")
      .map((item) => item.data)
      .filter((p) => p.status === "published");

    function firstItemImage(categorySlug) {
      const catProducts = products
        .filter((p) => p.category === categorySlug)
        .sort((a, b) => (a.order || 0) - (b.order || 0));
      if (!catProducts.length) return null;
      const first = catProducts[0];
      if (!first.image) return null;
      return { image: first.image, alt: first.alt || "" };
    }

    return groups.map((g) => {
      const groupCategories = categories
        .filter((c) => c.group === g.slug)
        .sort((a, b) => (a.order || 0) - (b.order || 0));

      let cardImage = g.card_image || null;
      let cardImageAlt = g.card_image_alt || g.label || "";
      if (!cardImage && groupCategories.length) {
        const resolved = firstItemImage(groupCategories[0].slug);
        if (resolved) {
          cardImage = resolved.image;
          cardImageAlt = resolved.alt || g.label;
        }
      }

      const categoryCards = groupCategories.map((c) => {
        const resolved = firstItemImage(c.slug);
        const catProductCount = products.filter((p) => p.category === c.slug).length;
        return {
          slug: c.slug,
          label: c.label,
          cardTitle: c.card_title || c.label,
          buttonLabel: c.button_label || c.card_title || c.label,
          description: c.description || "",
          permalink: c.permalink_path || "",
          cardImage: c.card_image || (resolved ? resolved.image : null),
          cardImageAlt: c.card_title || c.label || (resolved && resolved.alt) || "",
          hasProducts: catProductCount > 0,
          order: c.order || 0,
        };
      });

      return {
        slug: g.slug,
        label: g.label,
        description: g.description || "",
        permalink: g.permalink_path || "",
        order: g.order || 0,
        isDedicated: DEDICATED_GROUP_TEMPLATES.includes(g.slug),
        cardImage,
        cardImageAlt,
        categories: categoryCards,
      };
    });
  }

  eleventyConfig.addCollection("shopGroups", function (collectionApi) {
    return resolveShopGroups(collectionApi);
  });

  eleventyConfig.addCollection("dynamicGroupPages", function (collectionApi) {
    return resolveShopGroups(collectionApi).filter((g) => !g.isDedicated);
  });

  // Taxonomy-driven Category destination pages. Mirrors resolveShopGroups'
  // pattern one level down: reads active, published-elsewhere Categories
  // straight from content/taxonomy/categories/*.md (and their Subgroups
  // from content/taxonomy/subgroups/*.md) instead of the hand-maintained
  // _data/categoryPages.js list. Every text field has a sensible computed
  // default (drawn from the Category's own label/description or its
  // parent Group's label) so a brand-new CMS Category needs none of the
  // optional override fields filled in -- but every one of the 14
  // existing Categories has an explicit override wherever its current
  // live text/image differs from that default, so migrating to this
  // collection reproduces today's output exactly.
  //
  // "backpacks" is excluded here: it has its own hand-authored dedicated
  // template (templates/accessories-backpacks.njk) and was never on the
  // generic category-page.njk mechanism to begin with.
  const DEDICATED_CATEGORY_TEMPLATES = ["backpacks"];

  function resolveCategoryPages(collectionApi) {
    const groups = collectionApi.getFilteredByGlob("content/taxonomy/groups/*.md")
      .map((item) => item.data);
    const groupBySlug = new Map(groups.map((g) => [g.slug, g]));

    const categories = collectionApi.getFilteredByGlob("content/taxonomy/categories/*.md")
      .map((item) => item.data)
      .filter((c) => c.active && !DEDICATED_CATEGORY_TEMPLATES.includes(c.slug));

    const subgroups = collectionApi.getFilteredByGlob("content/taxonomy/subgroups/*.md")
      .map((item) => item.data)
      .filter((s) => s.active);

    const products = collectionApi.getFilteredByGlob("content/products/*.md")
      .map((item) => item.data)
      .filter((p) => p.status === "published");

    return categories.map((c) => {
      const group = groupBySlug.get(c.group);
      const groupLabel = group ? group.label : "";
      const groupPermalink = group ? group.permalink_path : "";

      const catProducts = products.filter((p) => p.category === c.slug);

      const catSubgroups = subgroups
        .filter((s) => s.category === c.slug)
        .sort((a, b) => (a.order || 0) - (b.order || 0));

      const subgroupLabels = {};
      catSubgroups.forEach((s) => { subgroupLabels[s.slug] = s.display_label || s.label; });

      return {
        slug: c.slug,
        permalink: c.permalink_path || "",
        pageTitle: c.label,
        metaDescription: c.meta_description || "",
        eyebrow: c.eyebrow || groupLabel,
        heroTitle: c.card_title || c.label,
        heroSubtitle: c.description || "",
        backLinkHref: groupPermalink,
        backLinkLabel: c.back_link_label || (groupLabel ? `\u2190 Back to ${groupLabel}` : ""),
        hasSubgroups: catSubgroups.length > 0,
        subgroupOrder: catSubgroups.map((s) => s.slug),
        subgroupLabels,
        hasProducts: catProducts.length > 0,
      };
    });
  }

  eleventyConfig.addCollection("derivedCategoryPages", function (collectionApi) {
    return resolveCategoryPages(collectionApi);
  });

  // Pagination source for category-page.njk: the same data, restricted to
  // Categories that actually have a permalink set. A Category with no
  // permalink_path yet (e.g. a brand-new one Vanessa is still setting up,
  // like accessories-jewelry today) simply doesn't get a page generated --
  // safer than generating one at a blank/broken URL, and doesn't require
  // guessing a URL on her behalf.
  eleventyConfig.addCollection("derivedCategoryPagesWithUrl", function (collectionApi) {
    return resolveCategoryPages(collectionApi).filter((c) => c.permalink);
  });

  // Shared category-page inventory. Starts with every published Product,
  // then folds in any published Look items Vanessa explicitly assigns to
  // Shop Categories. Amazon URL is the de-duplication key: if a Look item
  // already exists as a Product, the Product record wins for name/image
  // and the Look's extra category/subgroup assignments are merged into it.
  eleventyConfig.addCollection("allProducts", function (collectionApi) {
    const toArray = (value) => Array.isArray(value) ? value : (value ? [value] : []);
    const normalizeUrl = (value) => String(value || "").trim().toLowerCase();

    const products = collectionApi.getFilteredByGlob("content/products/*.md")
      .map((item) => ({ ...item.data }))
      .filter((p) => p.status === "published");

    const byUrl = new Map();
    for (const p of products) {
      const key = normalizeUrl(p.amazon_url);
      const normalized = {
        ...p,
        additional_categories: toArray(p.additional_categories),
        additional_subgroups: toArray(p.additional_subgroups)
      };
      if (key) byUrl.set(key, normalized);
    }

    const looks = collectionApi.getFilteredByGlob("content/looks/*.md")
      .map((item) => item.data)
      .filter((l) => l.status === "published");

    for (const look of looks) {
      for (const item of (look.items || [])) {
        const categories = toArray(item.shop_categories);
        if (!categories.length) continue;

        const subgroups = toArray(item.shop_subgroups);
        const key = normalizeUrl(item.amazon_url);
        if (!key) continue;

        if (byUrl.has(key)) {
          const existing = byUrl.get(key);
          existing.additional_categories = [...new Set([
            ...toArray(existing.additional_categories),
            ...categories.filter((slug) => slug !== existing.category)
          ])];
          existing.additional_subgroups = [...new Set([
            ...toArray(existing.additional_subgroups),
            ...subgroups.filter((slug) => slug !== existing.subgroup)
          ])];
          if (!existing.image && item.shop_image) existing.image = item.shop_image;
          if (!existing.alt && item.shop_image_alt) existing.alt = item.shop_image_alt;
        } else {
          byUrl.set(key, {
            name: item.label,
            image: item.shop_image,
            alt: item.shop_image_alt,
            amazon_url: item.amazon_url,
            status: "published",
            order: look.order || 0,
            category: null,
            subgroup: null,
            additional_categories: categories,
            additional_subgroups: subgroups,
            pixie_tip: "",
            personal_photo: "",
            personal_photo_alt: "",
            personal_video_url: "",
            source_look: look.title
          });
        }
      }
    }

    const withoutUrl = products
      .filter((p) => !normalizeUrl(p.amazon_url))
      .map((p) => ({
        ...p,
        additional_categories: toArray(p.additional_categories),
        additional_subgroups: toArray(p.additional_subgroups)
      }));

    return [...byUrl.values(), ...withoutUrl]
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  });
  // Plain JS filter, not a Nunjucks selectattr("equalto") chain -- that
  // form was found unreliable in this Nunjucks setup earlier in this
  // project. Real JS string comparison has no such ambiguity.
  eleventyConfig.addFilter("byCategory", function (products, slug) {
    return (products || []).filter((p) => {
      if (p.category === slug) return true;
      const additional = Array.isArray(p.additional_categories)
        ? p.additional_categories
        : (p.additional_categories ? [p.additional_categories] : []);
      return additional.includes(slug);
    });
  });

  eleventyConfig.addFilter("inSubgroup", function (product, slug) {
    if (!product) return false;
    if (product.subgroup === slug) return true;
    const additional = Array.isArray(product.additional_subgroups)
      ? product.additional_subgroups
      : (product.additional_subgroups ? [product.additional_subgroups] : []);
    return additional.includes(slug);
  });

  // Same reasoning as byCategory above -- confirmed during this migration
  // that `selectattr(attr, "equalto", value) | first` does not actually
  // filter in this Nunjucks setup; it silently returns the array's first
  // element regardless of the predicate. Plain JS filters below instead.
  eleventyConfig.addFilter("findBySlug", function (items, slug) {
    return (items || []).filter((i) => i.slug === slug)[0] || null;
  });

  eleventyConfig.addFilter("excludingSlugsWithProducts", function (items, slugsToExclude) {
    return (items || [])
      .filter((i) => !slugsToExclude.includes(i.slug) && i.hasProducts)
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  });

  eleventyConfig.addCollection("allLooks", function (collectionApi) {
    return collectionApi.getFilteredByGlob("content/looks/*.md")
      .map((item) => item.data)
      .filter((l) => l.status === "published")
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  });

  // Homepage editor picks are independent of Look ordering within collections.
  // Until any published Look is marked featured, preserve the existing first-four behavior.
  eleventyConfig.addFilter("homepageLookSelection", function (looks) {
    const published = looks || [];
    const featured = published.filter((look) => look.feature_on_homepage === true);
    if (featured.length === 0) return published.slice(0, 4);
    return featured.sort((a, b) =>
      (Number(a.homepage_feature_order) || 9999) - (Number(b.homepage_feature_order) || 9999)
      || (Number(a.order) || 0) - (Number(b.order) || 0)
      || String(a.title || "").localeCompare(String(b.title || ""))
    ).slice(0, 4);
  });

  // Published Looks assigned to the Mix • Match • Reuse destination.
  // This keeps the new page on the same CMS Look model Vanessa already
  // uses, while leaving every legacy Look on Shop Disney Collections.
  eleventyConfig.addCollection("mixMatchReuseLooks", function (collectionApi) {
    return collectionApi.getFilteredByGlob("content/looks/*.md")
      .map((item) => ({ ...item.data, anchorSlug: item.fileSlug }))
      .filter((l) => l.status === "published" && l.destination === "mix-match-reuse")
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  });

  eleventyConfig.addFilter("byTheme", function (looks, theme) {
    return (looks || []).filter((l) => l.theme === theme);
  });

  // Single implementation of the Pinterest-anchor sanitizer, reused by
  // both the safeAnchor template filter (what actually renders as
  // id="look-...") and the lookAnchorValidation build check below, so
  // validation always checks the exact value that ends up on the page.
  // Several existing Look filenames contain curly apostrophes, em dashes,
  // or an emoji (e.g. "men's-epcot-...", "a-little-park-day-magic-✨") --
  // those are valid in an HTML id attribute but unsafe/fragile once
  // copied into a URL field, so this only reshapes the *anchor string*;
  // it never touches the underlying filename, and is not a new Stable Slug.
  function computeSafeAnchor(slug) {
    return String(slug || "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/['’]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  eleventyConfig.addFilter("safeAnchor", computeSafeAnchor);

  // Build-time validation: every published Look's Pinterest anchor must
  // be non-empty and unique across all published Looks. A collision
  // would silently send two different Pinterest Pins to the same
  // outfit, and an empty anchor would render an unusable id="look-" --
  // both are real data errors, so this fails the build the same way
  // taxonomyValidation does (loud, with the conflicting Looks named)
  // rather than only warning.
  eleventyConfig.addCollection("lookAnchorValidation", function (collectionApi) {
    const looks = collectionApi.getFilteredByGlob("content/looks/*.md")
      .filter((item) => item.data.status === "published");

    const errors = [];
    const seenBy = new Map(); // anchor -> [identity strings]

    for (const item of looks) {
      const anchor = computeSafeAnchor(item.fileSlug);
      const identity = `"${item.data.title || "(untitled)"}" (${item.inputPath})`;

      if (!anchor) {
        errors.push(
          `Look ${identity} produced an empty/invalid Pinterest anchor from fileSlug "${item.fileSlug}".`
        );
        continue;
      }

      if (!seenBy.has(anchor)) seenBy.set(anchor, []);
      seenBy.get(anchor).push(identity);
    }

    for (const [anchor, identities] of seenBy) {
      if (identities.length > 1) {
        errors.push(
          `Duplicate Pinterest anchor "look-${anchor}" produced by ${identities.length} Looks: ` +
          identities.join(" and ") + "."
        );
      }
    }

    if (errors.length) {
      throw new Error(
        "Look anchor validation failed -- build stopped:\n" +
        errors.map((e) => "  - " + e).join("\n")
      );
    }

    return { checkedLooks: looks.length, uniqueAnchors: seenBy.size };
  });

  // Taxonomy-driven Collection Theme sections for the Shop Disney
  // Collections page (outfits.html). Mirrors the same derive-from-
  // taxonomy pattern already used for Categories: active Themes, sorted
  // by order, each paired with its published Looks (matched by the
  // stable Theme slug) -- a Theme with zero Looks (or inactive) is
  // simply absent from the result, so templates/outfits.njk never needs
  // to know about empty/inactive sections. A brand-new Theme created in
  // Sveltia automatically produces a new section here the moment it has
  // at least one published Look, with no template change required.
  eleventyConfig.addCollection("themeSections", function (collectionApi) {
    const themes = collectionApi.getFilteredByGlob("content/taxonomy/themes/*.md")
      .map((item) => item.data)
      .filter((t) => t.active)
      .sort((a, b) => (a.order || 0) - (b.order || 0));

    // anchorSlug carries Eleventy's own fileSlug (the Look's filename
    // stem) through onto each Look so templates/outfits.njk can render a
    // stable, unique per-Look anchor id (#look-<anchorSlug>) for direct
    // Pinterest-Pin linking. This is purely additive: it is not a new
    // Stable Slug field, doesn't touch the CMS schema, and the filename
    // itself is untouched -- Sveltia only sets it once at Look creation
    // and does not rename the file when the title changes later.
    const looks = collectionApi.getFilteredByGlob("content/looks/*.md")
      .map((item) => ({ ...item.data, anchorSlug: item.fileSlug }))
      .filter((l) => l.status === "published" && (l.destination || "disney-collections") === "disney-collections")
      .sort((a, b) => (a.order || 0) - (b.order || 0));

    return themes
      .map((t) => ({
        slug: t.slug,
        label: t.label,
        subtitle: t.subtitle || "",
        looks: looks.filter((l) => l.theme === t.slug),
      }))
      .filter((section) => section.looks.length > 0);
  });

  // --- Sitemap URL list ---------------------------------------------------
  // Eleventy's built-in collections.all only includes the *first* paginated
  // output of a template unless that template opts into
  // pagination.addAllPagesToCollections -- which category-page.njk and
  // group-page.njk don't, and changing that is out of scope here. So
  // rather than alter those two production templates, this collection
  // reuses the same resolveCategoryPages/resolveShopGroups data they
  // already render from to fill in the rest, de-duplicated (via Set)
  // against whatever collections.all does supply on its own.
  eleventyConfig.addCollection("sitemapUrls", function (collectionApi) {
    const urls = new Set();

    collectionApi.getAll().forEach((item) => {
      if (item.data && item.data.eleventyExcludeFromCollections) return;
      if (item.url) urls.add(item.url);
    });

    resolveCategoryPages(collectionApi)
      .filter((c) => c.permalink)
      .forEach((c) => urls.add("/" + c.permalink));

    resolveShopGroups(collectionApi)
      .filter((g) => !g.isDedicated && g.permalink)
      .forEach((g) => urls.add("/" + g.permalink));

    if (shopPaused) {
      // Stop advertising retired Shop / outfit collection pages in the sitemap.
      const retired = new Set([
        "shop.html", "outfits.html", "mix-match-reuse.html", "apparel.html",
        "accessories.html", "accessories-backpacks.html", "holidays.html",
        "sun-travel-essentials.html"
      ]);
      resolveCategoryPages(collectionApi).forEach((cat) => {
        if (cat.permalink) retired.add(cat.permalink.replace(/^\//, ""));
      });
      resolveShopGroups(collectionApi).forEach((group) => {
        if (group.permalink) retired.add(group.permalink.replace(/^\//, ""));
      });
      return Array.from(urls).filter((url) => !retired.has(url.replace(/^\//, ""))).sort();
    }
    return Array.from(urls).sort();
  });

  // --- Blog content collection -------------------------------------------
  // Each post lives as content/blog/<slug>.md; content/blog/blog.json (an
  // Eleventy directory data file) applies the shared layout, permalink
  // pattern, and "blogPosts" tag to every post automatically, so individual
  // post front matter only needs the content fields (title/date/tag/
  // excerpt/hero image/body) -- no per-post template or manual Blog Hub
  // card editing required going forward.
  eleventyConfig.addCollection("blogPosts", function (collectionApi) {
    const posts = collectionApi.getFilteredByGlob("content/blog/*.md")
      .filter((item) => item.data.status === "published");

    const errors = [];
    for (const item of posts) {
      const format = item.data.article_format || "standard";
      if (format === "uploaded-html" && !item.data.html_file) {
        errors.push(`Blog post "${item.data.title}" is set to Finished HTML Upload but has no HTML file.`);
      }
      if (!["standard", "uploaded-html"].includes(format)) {
        errors.push(`Blog post "${item.data.title}" has unknown Article Format "${format}".`);
      }
    }

    if (errors.length) {
      throw new Error(
        "Blog publishing validation failed -- build stopped:\n" +
        errors.map((e) => "  - " + e).join("\n")
      );
    }

    return posts.sort((a, b) => {
      const dateA = new Date(a.data.date).getTime();
      const dateB = new Date(b.data.date).getTime();
      if (dateB !== dateA) return dateB - dateA; // newest first
      return a.data.title.localeCompare(b.data.title); // deterministic tiebreak for same-date posts
    });
  });

  // Single structured-date formatter, used identically by both the Blog
  // Hub cards and each article's own page -- one source of truth, no
  // duplicated hand-typed date strings.
  eleventyConfig.addFilter("isoDate", function (d) {
    if (!d) return "";
    const date = (d instanceof Date) ? d : new Date(d);
    if (isNaN(date.getTime())) return String(d);
    return date.toISOString().slice(0, 10);
  });

  // Maps a Blog post's stored category slug to the human-readable label
  // already used by the Blog Hub's filter buttons.
  // Eleventy's collection-item .url always includes a leading "/" (URL
  // path from domain root). Every other link in this codebase is a bare
  // relative path (e.g. href="apparel.html"), so this strips that leading
  // slash to match the existing convention rather than introduce a new one.
  eleventyConfig.addFilter("stripLeadingSlash", function (url) {
    return (url || "").replace(/^\//, "");
  });

  eleventyConfig.addFilter("tagLabel", function (slug) {
    const labels = {
      "travel-tips": "Travel Tips",
      "disney-news": "Disney News & Updates",
      "parks-holidays": "Parks & Holidays",
      "outfit-inspiration": "Outfits & Packing",
      "family-accessibility": "Family & Accessibility"
    };
    return labels[slug] || slug;
  });

  return {
    dir: {
      input: ".",
      output: "_site",
      includes: "_includes"
    }
  };
}
