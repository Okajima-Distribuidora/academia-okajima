import { IconBooks, IconTag } from "@tabler/icons-react";
import { ComplementaryMaterialsList } from "@/components/library/complementary-materials-list";
import { buttonVariants } from "@/components/ui/button";
import type { HomeMaterialSection } from "@/lib/home/materials";

export function HomeMaterials({
  sections,
}: {
  sections: HomeMaterialSection[];
}) {
  if (!sections.length) return null;

  return (
    <section
      aria-labelledby="home-materials-title"
      className="flex flex-col gap-6 bg-background px-4 pt-8 pb-10 sm:px-6"
    >
      <header className="flex items-start gap-3.5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <IconBooks className="size-5" aria-hidden="true" stroke={1.8} />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h2
            id="home-materials-title"
            className="text-[1.375rem] leading-tight font-bold uppercase sm:text-3xl"
          >
            Arquivos
          </h2>
          <p className="text-sm text-muted-foreground sm:text-base">
            Materiais de apoio organizados por subcategoria.
          </p>
        </div>
      </header>
      {sections.map((section) => (
        <section
          key={section.subcategoryId}
          aria-labelledby={`home-materials-${section.subcategoryId}-title`}
          className="flex min-w-0 flex-col gap-4"
        >
          <header className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <IconTag
                className="size-5 shrink-0 text-muted-foreground"
                aria-hidden="true"
                stroke={1.8}
              />
              <div className="flex min-w-0 flex-col gap-1">
                <p className="text-xs text-muted-foreground">
                  {section.categoryName}
                </p>
                <h3
                  id={`home-materials-${section.subcategoryId}-title`}
                  className="text-lg leading-tight font-semibold wrap-anywhere sm:text-xl"
                >
                  {section.subcategoryName}
                </h3>
              </div>
            </div>
            <a
              href={`/biblioteca?category=${section.categoryId}&subcategory=${section.subcategoryId}`}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
              aria-label={`Ver todos os arquivos de ${section.subcategoryName}`}
            >
              Ver todos
            </a>
          </header>
          <ComplementaryMaterialsList
            materials={section.materials}
            layout="grid"
          />
        </section>
      ))}
    </section>
  );
}
