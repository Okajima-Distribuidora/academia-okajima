"use client";

import { useLenis } from "lenis/react";
import type { MouseEvent } from "react";
import { buttonVariants } from "@/components/ui/button";
import type { HomeCategoryNavigation } from "@/lib/home/catalog";
import { ethicsLibraryHref } from "@/lib/home/navigation";
import { cn } from "@/lib/utils";

export function CategoryFilter({
  categories,
}: {
  categories: HomeCategoryNavigation[];
}) {
  const lenis = useLenis();
  const navigationCategories = ["integracao", "industria", "okacast"].flatMap(
    (slug) => categories.filter((category) => category.slug === slug),
  );

  function scrollToCategory(
    event: MouseEvent<HTMLAnchorElement>,
    targetId: string,
  ) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const target = document.getElementById(targetId);
    if (!target) return;

    event.preventDefault();
    const immediate =
      event.detail === 0 ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (lenis) {
      lenis.resize();
      lenis.scrollTo(target, {
        duration: 1.2,
        easing: (progress) =>
          progress ** 3 * (progress * (progress * 6 - 15) + 10),
        immediate,
      });
    } else {
      target.scrollIntoView({
        behavior: immediate ? "instant" : "smooth",
        block: "start",
      });
    }

    const hash = `#${targetId}`;
    if (window.location.hash !== hash) {
      window.history.pushState(null, "", hash);
    }
  }

  return (
    <nav
      aria-label="Atalhos de conteúdo"
      className="home-category-filter scroll-fade-x overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <div className="home-category-track flex w-max gap-2">
        {navigationCategories.map((category) => (
          <a
            key={category.id}
            href={`#${category.anchorId}`}
            onClick={(event) => scrollToCategory(event, category.anchorId)}
            className={cn(
              buttonVariants({ variant: "secondary", size: "default" }),
              "home-category-link",
            )}
          >
            {category.label}
          </a>
        ))}
        <a
          href={ethicsLibraryHref(categories)}
          className={cn(
            buttonVariants({ variant: "secondary", size: "default" }),
            "home-category-link",
          )}
        >
          Código de ética
        </a>
      </div>
    </nav>
  );
}
