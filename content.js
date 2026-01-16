// content.js
// This script has access to the page content

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'updateTitle') {
    document.title = message.title;
  }
});
