"use client";
import type { MouseEvent } from "react";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

export function StudioPagination({
  page,
  pageSize,
  totalItems,
  href,
  onPageChange,
  disabled = false,
}: {
  page: number;
  pageSize: number;
  totalItems: number;
  href: (page: number) => string;
  onPageChange?: (page: number) => void;
  disabled?: boolean;
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const firstItem = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const props = (target: number, unavailable = false) => ({
    href: href(target),
    "aria-disabled": unavailable || disabled,
    tabIndex: unavailable || disabled ? -1 : undefined,
    className:
      unavailable || disabled ? "pointer-events-none opacity-50" : undefined,
    onClick: (event: MouseEvent<HTMLAnchorElement>) => {
      if (unavailable || disabled) {
        event.preventDefault();
        return;
      }
      if (
        onPageChange &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey &&
        !event.altKey
      ) {
        event.preventDefault();
        onPageChange(target);
      }
    },
  });
  return (
    <footer className="flex min-h-16 shrink-0 flex-col gap-3 border-t px-4 py-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <span>
        {firstItem}-{Math.min(totalItems, page * pageSize)} de{" "}
        {new Intl.NumberFormat("pt-BR").format(totalItems)}
      </span>
      <Pagination className="mx-0 w-auto justify-end">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious {...props(Math.max(1, page - 1), page <= 1)} />
          </PaginationItem>
          {getVisiblePages(page, totalPages).map((value, index) =>
            value === "ellipsis" ? (
              <PaginationItem key={`ellipsis-${index}`}>
                <PaginationEllipsis />
              </PaginationItem>
            ) : (
              <PaginationItem key={value}>
                <PaginationLink
                  {...props(value)}
                  aria-label={`Página ${value}`}
                  isActive={value === page}
                >
                  {value}
                </PaginationLink>
              </PaginationItem>
            ),
          )}
          <PaginationItem>
            <PaginationNext
              {...props(Math.min(totalPages, page + 1), page >= totalPages)}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </footer>
  );
}
function getVisiblePages(
  currentPage: number,
  totalPages: number,
): Array<number | "ellipsis"> {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  if (currentPage <= 3) return [1, 2, 3, 4, "ellipsis", totalPages];
  if (currentPage >= totalPages - 2)
    return [
      1,
      "ellipsis",
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages,
    ];

  return [
    1,
    "ellipsis",
    currentPage - 1,
    currentPage,
    currentPage + 1,
    "ellipsis",
    totalPages,
  ];
}
