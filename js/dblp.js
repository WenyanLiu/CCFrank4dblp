/**
 * MIT License
 *
 * Copyright (c) 2019-2023 WenyanLiu (https://github.com/WenyanLiu/CCFrank4dblp), FlyingFog (https://github.com/FlyingFog)
 */

const dblp = {};

dblp.rankSpanList = [];
dblp._pollInterval = null;

dblp.run = function () {
  let url = window.location.pathname;
  if (url.includes("/pid/")) {
    dblp.appendRanks();
  } else if (url.includes("/db/")) {
    if (url.includes("/index.html")) {
      dblp.appendRank("h1");
    } else {
      dblp.appendRank("#breadcrumbs > ul > li > span:nth-child(3) > a > span");
    }
  } else {
    let popstateBound = false;
    dblp._pollInterval = setInterval(function () {
      // A hidden tab has no results to badge; skip the full DOM scan.
      if (document.hidden) return;
      let message = $("#completesearch-publs > div > p.waiting");
      if (message.css("display") == "none") {
        if (!popstateBound) {
          $(window).bind("popstate", function () {
            dblp.appendRanks();
          });
          popstateBound = true;
        }
        dblp.appendRanks();
      }
    }, 700);
    window.addEventListener("pagehide", dblp.stop);
  }
};

dblp.stop = function () {
  if (dblp._pollInterval !== null) {
    clearInterval(dblp._pollInterval);
    dblp._pollInterval = null;
  }
};

dblp.appendRanks = function () {
  let elements = $("cite > a");
  const TRAILING_NUMERIC_PATTERN = /[0-9]{1,4}(-[0-9]{1,4})?$/;
  elements.each(function () {
    let element = $(this);
    // href can be absent on partially rendered / changed DOM.
    let source = element.attr("href") || "";
    if (source.length != 0 && !element.next().hasClass("ccf-rank")) {
      for (let getRankSpan of dblp.rankSpanList) {
        let issueName = element.find("span[itemprop=issueNumber]").text();
        if (issueName.length != 0 && isNaN(issueName)) {
          var abbrName = ccf.abbrFull[issueName];
          if (typeof abbrName != "undefined") {
            element.after(getRankSpan(issueName, "abbr"));
            continue;
          }
        }

        let urls = source.substring(
          source.indexOf("/db/") + 3,
          source.lastIndexOf(".html"),
        );
        let issue = "";
        if (TRAILING_NUMERIC_PATTERN.test(urls)) {
          issue = urls.match(TRAILING_NUMERIC_PATTERN)[0];
          urls = urls.replace(TRAILING_NUMERIC_PATTERN, "");
        } else {
          urls = "";
        }
        element.after(
          getRankSpan(ccf.resolveVenueUrl(urls, issue), "url"),
        );
      }
    }
  });
};

dblp.appendRank = function (selector) {
  let element = $(selector);
  let headline = window.location.pathname;
  if (headline.length != 0) {
    for (let getRankSpan of dblp.rankSpanList) {
      let urls = headline.substring(
        headline.indexOf("/db/") + 3,
        headline.lastIndexOf("/"),
      );
      // `urls` already starts with "/" (e.g. /journals/pacmmod).
      let url = ccf.rankDb[urls];
      if (typeof url === "undefined" && urls.indexOf("/journals/") === 0) {
        // New journals may not be in the rankDb index yet; rebuild the
        // canonical dblp venue key (e.g. /journals/pacmmod -> /journals/pacmmod/pacmmod).
        let parts = urls.split("/").filter(Boolean);
        url = urls + "/" + parts[parts.length - 1];
      }
      element.after(getRankSpan(ccf.resolveVenueUrl(url, ""), "url"));
    }
  }
};
