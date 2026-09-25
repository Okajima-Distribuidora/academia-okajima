// Academia visibility values, independent of Vimeo configuration.
export function watchableVideoPrivacies(isAdmin: boolean): number[] {
  return isAdmin ? [0, 1, 2] : [0, 1];
}
