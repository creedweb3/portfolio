// CV page: on screens narrower than the paper, show the whole sheet scaled to fit the width
// (same layout as the desktop page and the PDF) instead of reflowing it into a long column.
(() => {
  const page = document.querySelector(".page");
  if (!page || !CSS.supports("zoom", "1")) return;
  const PAPER = 860, GAP = 16;
  const fit = () => {
    const z = Math.min(1, (document.documentElement.clientWidth - GAP * 2) / PAPER);
    page.classList.toggle("fit", z < 1);
    page.style.setProperty("--cv-z", z.toFixed(4));
  };
  fit();
  addEventListener("resize", fit, { passive: true });
})();
