export function Icon({ name, size }) {
  return <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 24 24">
    <use href={'/ui-dist/icons.svg#' + name} />
  </svg>;
}
