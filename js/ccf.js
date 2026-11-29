/**
 * MIT License
 *
 * Copyright (c) 2019-2023 WenyanLiu (https://github.com/WenyanLiu/CCFrank4dblp), Kai Chen (https://github.com/FunClip), dozed (https://github.com/dozed)
 */

const ccf = {};

// Initialise the dictionaries as prototype-less objects so keys such as
// "constructor" / "__proto__" can never resolve to Object.prototype values.
// ccf.install() fills them from CCF_RANKS as soon as the data file has loaded.
function emptyDict() {
  return Object.create(null);
}

ccf.rankUrl = emptyDict();
ccf.rankFullName = emptyDict();
ccf.rankAbbrName = emptyDict();
ccf.rankDb = emptyDict();
ccf.fullUrl = emptyDict();
ccf.abbrFull = emptyDict();
ccf.indexWarnings = [];

/**
 * Build the six lookup dictionaries from the structured CCF_RANKS array.
 * This replaces dataGen.js: there is no generated file to keep in sync and
 * no build step - the published zip is still plain source code.
 *
 * Validation is deliberately strict for things that change what users see
 * (rank values, missing fields, conflicting canonical URLs) and permissive
 * for deliberate aliases (one dblpKey / full name / abbreviation serving
 * several rows); those are recorded in index.warnings for review.
 */
ccf.buildIndex = function (rows, abbrAliases) {
  const idx = {
    rankUrl: emptyDict(),
    rankFullName: emptyDict(),
    rankAbbrName: emptyDict(),
    rankDb: emptyDict(),
    fullUrl: emptyDict(),
    abbrFull: emptyDict(),
    warnings: [],
  };
  const VALID_RANKS = new Set(["A", "B", "C", "P"]);
  const seenUrlRank = emptyDict();
  const seenDb = emptyDict();
  const seenFullUrl = emptyDict();
  const seenAbbr = emptyDict();

  const warn = (msg) => idx.warnings.push(msg);

  rows.forEach((r, i) => {
    const where = "CCF_RANKS[" + i + "] (" + (r.full || "?") + ")";
    if (!VALID_RANKS.has(r.rank)) {
      throw new Error(where + ": invalid rank " + JSON.stringify(r.rank));
    }
    if (typeof r.full !== "string" || r.full.length === 0) {
      throw new Error(where + ": missing full name");
    }
    if (typeof r.abbr !== "string") {
      throw new Error(where + ': abbr must be a string (use "" when absent)');
    }
    if (!r.noDblpUrl) {
      if (typeof r.url !== "string" || r.url.charAt(0) !== "/") {
        throw new Error(where + ": url must start with '/'");
      }
      if (typeof r.dblpKey !== "string") {
        throw new Error(where + ": missing dblpKey");
      }
    }

    const fullKey = r.full.toUpperCase();

    if (!r.noDblpUrl) {
      // Only owning rows define the canonical URL's rank and display name.
      // shareUrl rows are aliases that keep contributing the other tables.
      if (!r.shareUrl) {
        if (seenUrlRank[r.url] !== undefined && seenUrlRank[r.url] !== r.rank) {
          throw new Error(
            where +
              ": rank conflict on " +
              r.url +
              " (" +
              seenUrlRank[r.url] +
              " vs " +
              r.rank +
              ") - mark the alias row with shareUrl: true",
          );
        }
        seenUrlRank[r.url] = r.rank;
        idx.rankUrl[r.url] = r.rank;
        idx.rankFullName[r.url] = r.full;
        idx.rankAbbrName[r.url] = r.abbr;
      }

      if (r.dblpKey !== "") {
        if (seenDb[r.dblpKey] !== undefined && seenDb[r.dblpKey] !== r.url) {
          warn(
            "dblpKey alias " +
              r.dblpKey +
              " -> " +
              r.url +
              " (was " +
              seenDb[r.dblpKey] +
              ")",
          );
        }
        seenDb[r.dblpKey] = r.url;
        idx.rankDb[r.dblpKey] = r.url;
      }

      if (
        seenFullUrl[fullKey] !== undefined &&
        seenFullUrl[fullKey] !== r.url
      ) {
        warn(
          "full name alias " +
            r.full +
            " -> " +
            r.url +
            " (was " +
            seenFullUrl[fullKey] +
            ")",
        );
      }
      seenFullUrl[fullKey] = r.url;
      idx.fullUrl[fullKey] = r.url;
    }

    // Entries without a dblp URL cannot resolve to a rank, so keep their
    // abbreviations out of the index as well (no dangling abbrFull keys).
    if (r.abbr !== "" && !r.noDblpUrl) {
      if (seenAbbr[r.abbr] !== undefined && seenAbbr[r.abbr] !== fullKey) {
        warn(
          "abbr alias " +
            r.abbr +
            " -> " +
            r.full +
            " (was " +
            seenAbbr[r.abbr] +
            ")",
        );
      }
      seenAbbr[r.abbr] = fullKey;
      idx.abbrFull[r.abbr] = fullKey;
    }
  });

  Object.keys(abbrAliases || {}).forEach((alias) => {
    const target = abbrAliases[alias];
    if (idx.abbrFull[target] === undefined) {
      throw new Error("abbr alias " + alias + ": unknown target " + target);
    }
    idx.abbrFull[alias] = idx.abbrFull[target];
  });

  return idx;
};

/**
 * Install the index onto ccf (idempotent). Called at load time and lazily as
 * a fallback so a different content-script order cannot leave us with empty
 * dictionaries.
 */
ccf.install = function (rows, abbrAliases) {
  if (ccf._index) return ccf._index;
  if (!rows && typeof CCF_RANKS !== "undefined") rows = CCF_RANKS;
  if (!abbrAliases && typeof CCF_ABBR_ALIASES !== "undefined") {
    abbrAliases = CCF_ABBR_ALIASES;
  }
  if (!rows) return null;

  const idx = ccf.buildIndex(rows, abbrAliases || {});
  ccf.rankUrl = idx.rankUrl;
  ccf.rankFullName = idx.rankFullName;
  ccf.rankAbbrName = idx.rankAbbrName;
  ccf.rankDb = idx.rankDb;
  ccf.fullUrl = idx.fullUrl;
  ccf.abbrFull = idx.abbrFull;
  ccf.indexWarnings = idx.warnings;
  ccf._index = idx;

  // Cheap regression assertions for the mistakes this refactor fixes.
  const expectations = [
    ["/journals/tods/tods", "A"],
    ["/journals/jacm/jacm", "A"],
    ["/journals/bioinformatics/bioinformatics", "A"],
    ["/journals/tiot/tiot", "C"],
    ["/journals/www/www", "B"],
    ["/conf/www/www", "A"],
    ["/conf/spin/spin", "C"],
    ["/journals/corr/corr", "P"],
  ];
  expectations.forEach(([url, expected]) => {
    const actual = idx.rankUrl[url];
    if (actual !== expected) {
      throw new Error(
        "CCF index regression: " +
          url +
          " expected " +
          expected +
          " got " +
          actual,
      );
    }
  });
  if (idx.abbrFull[""] !== undefined) {
    throw new Error(
      "CCF index regression: empty abbreviation must not be indexed",
    );
  }
  if (
    idx.rankFullName["/journals/bioinformatics/bioinformatics"] !==
    "Bioinformatics"
  ) {
    throw new Error(
      "CCF index regression: Bioinformatics display name was overwritten",
    );
  }
  return idx;
};

if (typeof CCF_RANKS !== "undefined") {
  ccf.install(
    CCF_RANKS,
    typeof CCF_ABBR_ALIASES !== "undefined" ? CCF_ABBR_ALIASES : {},
  );
}

ccf.getRankInfo = function (refine, type) {
  if (!ccf._index) ccf.install();

  let rankInfo = {};
  rankInfo.ranks = [];
  rankInfo.info = "";
  let rank;
  let url;
  const key = typeof refine === "string" ? refine.trim() : "";

  if (type == "url") {
    url = key;
    rank = ccf.rankUrl[url];
  } else if (type == "abbr" || type == "meeting") {
    if (key === "") {
      // WoS sometimes supplies an empty conference name. It used to hit
      // abbrFull[""] === "ARXIV" and render a bogus "Preprint" badge.
      rank = "none";
    } else {
      let full = ccf.abbrFull[key];
      if (full === undefined && type == "abbr") {
        // dblp issue names occasionally carry a trailing issue digit
        // (e.g. CCS13 -> CCS). Only accept an unambiguous prefix hit.
        const base = key.substring(0, key.length - 1).toUpperCase();
        const matches = Object.keys(ccf.fullUrl).filter(function (k) {
          return k.indexOf(base) == 0;
        });
        if (matches.length === 1) full = matches[0];
      }
      url = full === undefined ? undefined : ccf.fullUrl[full];
      rank = url === undefined ? undefined : ccf.rankUrl[url];
    }
  } else {
    // WoS "publication": fullUrl is keyed by the UPPER-CASED full name.
    url = ccf.fullUrl[key.toUpperCase()];
    rank = url === undefined ? undefined : ccf.rankUrl[url];
  }

  if (rank === undefined || rank === "none") {
    rank = "none";
    rankInfo.info = "Not Found\n";
  } else {
    const fullName = ccf.rankFullName[url] || "";
    const abbrname = ccf.rankAbbrName[url] || "";
    rankInfo.info = fullName + (abbrname !== "" ? " (" + abbrname + ")" : "");
    rankInfo.info += rank == "P" ? ": Preprint\n" : ": CCF " + rank + "\n";
  }
  rankInfo.ranks.push(rank);
  return rankInfo;
};

ccf.getRankClass = function (ranks) {
  const rank = ranks && ranks[0];
  if (rank === "A" || rank === "B" || rank === "C" || rank === "P") {
    return "ccf-" + rank.toLowerCase();
  }
  return "ccf-none";
};

/**
 * Some conference proceedings are published as journal volumes in dblp, and a
 * single dblp journal URL covers several CCF-ranked conferences. PACMMOD
 * publishes both SIGMOD (A) and PODS (B) tracks; issues 2 and 5 are PODS.
 */
ccf.proceedingsJournalRules = {
  "/journals/pacmmod/pacmmod": {
    podsIssues: [2, 5],
    podsUrl: "/conf/pods/pods",
    defaultUrl: "/conf/sigmod/sigmod",
  },
};

ccf.resolveVenueUrl = function (url, issue) {
  if (!url) return url;
  // rankDb has no entry for PACMMOD; browse pages can still hand us the
  // journal-level dblp key, so normalize it before applying the rules.
  if (url === "/journals/pacmmod") url = "/journals/pacmmod/pacmmod";
  let rule = ccf.proceedingsJournalRules[url];
  if (!rule) return url;
  let issueNumber = Number(String(issue || "").trim());
  return rule.podsIssues.includes(issueNumber) ? rule.podsUrl : rule.defaultUrl;
};

/**
 * Human-readable texts for rank lookup failures.
 * Shown as a clickable badge so users can tell a lookup failure apart from
 * a venue that genuinely has no CCF rank.
 */
ccf.failInfo = {
  "rate-limit": {
    label: "请求过多",
    detail: "HTTP 429: dblp API 请求过于频繁，请稍后重试。",
  },
  network: {
    label: "网络异常",
    detail: "无法连接 dblp API，请检查网络后重试。",
  },
  timeout: {
    label: "请求超时",
    detail: "dblp API 请求超时，请稍后重试。",
  },
  server: {
    label: "服务异常",
    detail: "dblp API 返回了错误状态码，请稍后重试。",
  },
  parse: {
    label: "解析失败",
    detail: "dblp API 返回的数据无法解析，请稍后重试。",
  },
  busy: {
    label: "请求过多",
    detail: "同一条目的查询正在进行中，请稍后刷新页面。",
  },
  "no-results": {
    label: "暂未收录",
    detail: "dblp 暂未返回该论文的出版信息（可能是收录延迟），点击标记可重试。",
  },
  unknown: {
    label: "查询失败",
    detail: "查询排名时发生未知错误，请稍后重试。",
  },
};

ccf.getFailSpan = function (kind, status) {
  let info = ccf.failInfo[kind] || ccf.failInfo.unknown;
  let detail = info.detail;
  if (kind === "server" && status) {
    detail = "dblp API 返回 HTTP " + status + "，请稍后重试。";
  }
  return $("<span>")
    .addClass("ccf-rank")
    .addClass("ccf-fail")
    .text(info.label)
    .addClass("ccf-tooltip")
    .append($("<pre>").addClass("ccf-tooltiptext").text(detail));
};

ccf.getRankSpan = function (refine, type) {
  let rankInfo = ccf.getRankInfo(refine, type);
  let span = $("<span>")
    .addClass("ccf-rank")
    .addClass(ccf.getRankClass(rankInfo.ranks));
  let firstRank = rankInfo.ranks[0];
  if (firstRank == "P") {
    span.text("Preprint");
  } else if (firstRank == "none") {
    span.text("CCF None");
  } else {
    span.text("CCF " + firstRank);
  }
  if (rankInfo.info.length != 0) {
    span
      .addClass("ccf-tooltip")
      .append($("<pre>").addClass("ccf-tooltiptext").text(rankInfo.info));
  }
  return span;
};
