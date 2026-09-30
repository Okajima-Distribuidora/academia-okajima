export const libraryEditorSections = [
  {
    id: "details",
    parameter: "detalhes",
    label: "Detalhes",
    title: "Detalhes do arquivo",
  },
  {
    id: "analytics",
    parameter: "analises",
    label: "Análises",
    title: "Análises do arquivo",
  },
  {
    id: "files",
    parameter: "arquivos",
    label: "Arquivos",
    title: "Arquivos",
  },
  {
    id: "comments",
    parameter: "comentarios",
    label: "Comentários",
    title: "Comentários",
  },
  {
    id: "category",
    parameter: "categoria",
    label: "Categorias",
    title: "Categorias",
  },
] as const;
export function libraryEditorSection(parameter: string | null) {
  return (
    libraryEditorSections.find((item) => item.parameter === parameter) ??
    libraryEditorSections[0]
  );
}
