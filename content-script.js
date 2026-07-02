function getVisiblePageText() {
  const clone = document.body.cloneNode(true);
  clone.querySelectorAll("script, style, noscript, svg, canvas, iframe").forEach((node) => node.remove());

  const title = document.title ? `Title: ${document.title}` : "";
  const url = `URL: ${location.href}`;

  const text = clone.innerText
    .replace(/\s+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();

  return [title, url, text].filter(Boolean).join("\n\n").slice(0, 45000);
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "SCRAPE_VISIBLE_TEXT") {
    return false;
  }

  sendResponse({
    text: getVisiblePageText()
  });

  return true;
});