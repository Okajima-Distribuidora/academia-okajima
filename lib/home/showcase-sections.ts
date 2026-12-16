import type {
  HomeCategory,
  HomeCategorySection,
  HomeSubcategory,
  RecentVideo,
} from "./catalog";
import type { HomeMaterialSection } from "./materials";

export interface HomeShowcaseSection {
  category: HomeCategory;
  subcategories: {
    subcategory: Pick<HomeSubcategory, "id" | "label">;
    videos: RecentVideo[];
    materials: HomeMaterialSection | null;
  }[];
}

export function homeShowcaseSections(
  categories: HomeCategory[],
  videoSections: HomeCategorySection[],
  materialSections: HomeMaterialSection[],
): HomeShowcaseSection[] {
  const materialsBySubcategory = new Map(
    materialSections.map((section) => [String(section.subcategoryId), section]),
  );
  return categories.flatMap((category) => {
    const videos = videoSections.find(
      (section) => section.category.id === category.id,
    );
    const subcategories: HomeShowcaseSection["subcategories"] = (
      videos?.subcategories ?? []
    ).map((section) => ({
      ...section,
      materials: materialsBySubcategory.get(section.subcategory.id) ?? null,
    }));
    const videoSubcategories = new Set(
      subcategories.map((section) => section.subcategory.id),
    );
    for (const materials of materialSections) {
      if (
        String(materials.categoryId) !== category.id ||
        videoSubcategories.has(String(materials.subcategoryId))
      )
        continue;
      subcategories.push({
        subcategory: {
          id: String(materials.subcategoryId),
          label: materials.subcategoryName,
        },
        videos: [],
        materials,
      });
    }
    return subcategories.length ? [{ category, subcategories }] : [];
  });
}
