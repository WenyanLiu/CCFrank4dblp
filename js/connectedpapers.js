/**
 * MIT License
 *
 * Copyright (c) 2019-2023 WenyanLiu (https://github.com/WenyanLiu/CCFrank4dblp), purplewall1206 (https://github.com/purplewall1206), mra42 (https://github.com/mra42)
 */

const connectedpapers = {};

connectedpapers.rankSpanList = [];

const cpQueueDelay = (index) => Math.min(100 * index, 2000);

connectedpapers.run = function () {
  setInterval(function () {
    if (document.hidden) return;
    if (window.location.pathname.indexOf("/main") != -1) {
      connectedpapers.appendRank();
      connectedpapers.appendRanks();
    }
  }, 700);
};

connectedpapers.appendRank = function () {
  let element = $(".list-group-item-mod.minilist-main-paper.main");
  let nodes = element.find(".horizontal-flexbox");
  let titlenode = nodes[1];
  let datanode = $(nodes[2]).find("div");
  let target = titlenode ? $(titlenode).find("h5") : $();
  // The site can render partial DOM while loading; skip instead of throwing,
  // and only queue once the badge anchor actually exists.
  if (!titlenode || datanode.length < 2 || !target.length) return;

  let title = titlenode.innerText;
  let author = datanode[0].innerText.split(/[\s.,]+/)[1];
  let year = datanode[1].innerText;
  fetchRank(target, title, author, year, connectedpapers);
};

connectedpapers.appendRanks = function () {
  let elements = $(".list-group-item-mod.minilist-list-entry");
  elements.each(function (index) {
    let row = $(this);
    if (row.hasClass("ccf-ranked")) return;
    let nodes = row.find(".horizontal-flexbox");
    let titlenode = nodes[0];
    let datanode = $(nodes[1]).find("div");
    if (!titlenode || datanode.length < 2) return;

    let title = titlenode.innerText;
    let author = datanode[0].innerText.split(/[\s.,]+/)[1];
    let year = datanode[1].innerText;
    row.addClass("ccf-ranked");
    setTimeout(function () {
      fetchRank($(titlenode).find("h5"), title, author, year, connectedpapers);
    }, cpQueueDelay(index));
  });
};
