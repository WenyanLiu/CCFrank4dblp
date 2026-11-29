/**
 * MIT License
 *
 * Copyright (c) 2019-2023 WenyanLiu (https://github.com/WenyanLiu/CCFrank4dblp), mra42 (https://github.com/mra42)
 */

const scholar = {};

scholar.rankSpanList = [];

// Long result lists used to queue one timer per row on every poll, with a
// delay of 100ms * index (unbounded). Mark rows once and cap the delay.
const scholarQueueDelay = (index) => Math.min(100 * index, 2000);

scholar.run = function () {
  let url = window.location.pathname;
  if (url == "/scholar") {
    scholar.appendRank();
  } else if (url == "/citations") {
    scholar.appendRanks(); // 页面加载时先处理一次作者主页上的条目
    scholar.observeCitations(); // 然后设置观察者以处理动态加载的条目
  }
};

scholar.appendRank = function () {
  let elements = $("#gs_res_ccl_mid > div > div.gs_ri");
  elements.each(function (index) {
    let row = $(this);
    if (row.hasClass("ccf-ranked")) return;
    let node = row.find("h3 > a");
    let title = node.text();
    // Skip entries whose DOM changed so one malformed result cannot abort the loop.
    if (!node.length || !title || node.next().hasClass("ccf-rank")) return;

    let data = row
      .find("div.gs_a")
      .text()
      .replace(/[\,\-\…]/g, "")
      .split(" ");
    let author = data[1];
    let year = data.slice(-3)[0];
    row.addClass("ccf-ranked");
    setTimeout(function () {
      fetchRank(node, title, author, year, scholar);
    }, scholarQueueDelay(index));
  });
};

scholar.observeCitations = function () {
  console.debug("Start citations ...");
  const observer = new MutationObserver((mutationsList, observer) => {
    for (const mutation of mutationsList) {
      if (mutation.type === "childList" && mutation.addedNodes.length > 0) {
        // 检查是否有新的文献项被添加到列表
        scholar.appendRanks();
      }
    }
  });

  // 开始观察文献列表的变化
  const targetNode = document.getElementById("gsc_a_b");
  if (targetNode) {
    observer.observe(targetNode, { childList: true, subtree: true });
  }
};

scholar.appendRanks = function () {
  let elements = $("tr.gsc_a_tr");
  elements.each(function (index) {
    let node = $(this).find("td.gsc_a_t > a").first();
    let title = node.text();
    if (
      !node.length ||
      !title ||
      node.next().hasClass("ccf-rank") ||
      $(this).hasClass("ccf-ranked")
    ) {
      return;
    }
    let gray = $(this).find("div.gs_gray")[0];
    let author = gray
      ? gray.innerText.replace(/[\,\…]/g, "").split(" ")[1]
      : "";
    let year = $(this).find("td.gsc_a_y").text();
    $(this).addClass("ccf-ranked");
    setTimeout(function () {
      fetchRank(node, title, author, year, scholar);
    }, scholarQueueDelay(index));
  });
};
