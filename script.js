// Each content_scripts group injects only its own site adapter, so guard
// every module reference instead of assuming all five adapters are present.
[
  typeof dblp !== "undefined" ? dblp : null,
  typeof scholar !== "undefined" ? scholar : null,
  typeof connectedpapers !== "undefined" ? connectedpapers : null,
  typeof semanticscholar !== "undefined" ? semanticscholar : null,
  typeof wos !== "undefined" ? wos : null,
].forEach(function (site) {
  if (site) site.rankSpanList.push(ccf.getRankSpan);
});

const hostname = window.location.hostname;
if (hostname.startsWith("dblp") && typeof dblp !== "undefined") {
  dblp.run();
} else if (
  hostname.startsWith("scholar.google") &&
  typeof scholar !== "undefined"
) {
  scholar.run();
} else if (
  hostname.includes("connectedpaper") &&
  typeof connectedpapers !== "undefined"
) {
  connectedpapers.run();
} else if (
  hostname.includes("semanticscholar") &&
  typeof semanticscholar !== "undefined"
) {
  semanticscholar.run();
} else if (
  (hostname.includes("webofscience") || hostname.includes("clarivate")) &&
  typeof wos !== "undefined"
) {
  wos.run();
}

// filter.js is injected only for dblp; it also checks the hostname itself.
if (typeof filter !== "undefined") filter.init();
