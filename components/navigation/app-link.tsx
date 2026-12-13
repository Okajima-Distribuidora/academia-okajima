"use client";

import NextLink from "next/link";
import { useRouter } from "next/navigation";
import {
  type ComponentPropsWithoutRef,
  forwardRef,
  useImperativeHandle,
  useRef,
} from "react";
import { usePageNavigation } from "./navigation-feedback";

const AppLink = forwardRef<
  HTMLAnchorElement,
  ComponentPropsWithoutRef<typeof NextLink>
>(function AppLink({ onNavigate, ...props }, ref) {
  const link = useRef<HTMLAnchorElement>(null);
  const router = useRouter();
  const navigate = usePageNavigation();
  useImperativeHandle(ref, () => link.current as HTMLAnchorElement);

  return (
    <NextLink
      {...props}
      ref={link}
      onNavigate={(event) => {
        let prevented = false;
        onNavigate?.({
          preventDefault() {
            prevented = true;
            event.preventDefault();
          },
        });
        if (prevented || !navigate || !link.current) return;
        const destination = new URL(link.current.href);
        // In-page anchors keep their existing scrolling behavior.
        if (
          destination.pathname === window.location.pathname &&
          destination.search === window.location.search
        )
          return;
        event.preventDefault();
        navigate(() => {
          const method = props.replace ? router.replace : router.push;
          method(destination.pathname + destination.search + destination.hash, {
            scroll: props.scroll,
            transitionTypes: props.transitionTypes,
          });
        });
      }}
    />
  );
});

export default AppLink;
