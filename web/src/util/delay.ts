export function delay(ms = 280) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}
