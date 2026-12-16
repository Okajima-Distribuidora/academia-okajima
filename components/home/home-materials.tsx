import { IconBooks } from "@tabler/icons-react";
import { ComplementaryMaterialsList } from "@/components/library/complementary-materials-list";
import { buttonVariants } from "@/components/ui/button";
import type { HomeMaterialSection } from "@/lib/home/materials";

export function HomeMaterials({ section }: { section: HomeMaterialSection }) {
  return (
    <section
      aria-labelledby={`home-materials-${section.subcategoryId}-title`}
      className="flex min-w-0 flex-col gap-4 px-4 pt-1 pb-8 sm:px-6"
    >
      <header className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <IconBooks
            className="size-5 shrink-0 text-muted-foreground"
            aria-hidden="true"
            stroke={1.8}
          />
          <h3
            id={`home-materials-${section.subcategoryId}-title`}
            className="text-base leading-tight font-semibold wrap-anywhere sm:text-lg"
          >
            Arquivos de {section.subcategoryName}
          </h3>
        </div>
        <a
          href={`/biblioteca?category=${section.categoryId}&subcategory=${section.subcategoryId}`}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
          aria-label={`Ver todos os arquivos de ${section.subcategoryName}`}
        >
          Ver todos
        </a>
      </header>
      <ComplementaryMaterialsList materials={section.materials} layout="grid" />
    </section>
  );
}
