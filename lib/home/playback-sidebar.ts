export function playbackSidebarKey(pathname: string, videoId: string | null) {
  return /^\/categoria-[^/]+\/watch\/?$/.test(pathname)
    ? `${pathname}?v=${videoId ?? ""}`
    : null;
}

export interface PlaybackSidebarState {
  routeKey: string | null;
  browseOpen: boolean;
  open: boolean;
  openMobile: boolean;
}

export function createPlaybackSidebarState(
  routeKey: string | null,
): PlaybackSidebarState {
  return {
    routeKey,
    browseOpen: true,
    open: routeKey === null,
    openMobile: false,
  };
}

export function updatePlaybackSidebarState(
  state: PlaybackSidebarState,
  action:
    | { type: "route"; key: string | null }
    | { type: "desktop" | "mobile"; open: boolean },
): PlaybackSidebarState {
  if (action.type === "route") {
    if (state.routeKey === action.key) return state;
    return {
      ...state,
      routeKey: action.key,
      open: action.key === null ? state.browseOpen : false,
      openMobile: false,
    };
  }
  if (action.type === "mobile") return { ...state, openMobile: action.open };
  return {
    ...state,
    open: action.open,
    browseOpen: state.routeKey === null ? action.open : state.browseOpen,
  };
}
