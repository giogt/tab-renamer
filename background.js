// background.js
// This script runs in the background when the extension is active

// Map to store custom tabNames by tab ID
const tabNames = new Map();

// Listen for keyboard shortcut
chrome.commands.onCommand.addListener((command, tab) => {
  if (command === "rename-tab") {
    // Inject the rename dialog into the active tab
    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: showRenameDialog,
      args: [tabNames.get(tab.id) || tab.title],
    });
  }
});

// Function to be injected into the page
function showRenameDialog(currentTitle) {
  // Remove existing dialog if present
  const existingDialog = document.getElementById("tab-renamer-dialog");
  if (existingDialog) {
    existingDialog.remove();
  }

  // Create dialog overlay
  const overlay = document.createElement("div");
  overlay.id = "tab-renamer-dialog";
  overlay.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 2147483647;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  `;

  // Create dialog box
  const dialog = document.createElement("div");
  dialog.style.cssText = `
    background: white;
    padding: 24px;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
    min-width: 400px;
  `;

  // Create title
  const title = document.createElement("h2");
  title.textContent = "Rename Tab";
  title.style.cssText = `
    margin: 0 0 16px 0;
    font-size: 18px;
    color: #333;
  `;

  // Create input field
  const input = document.createElement("input");
  input.type = "text";
  input.value = currentTitle;
  input.style.cssText = `
    width: 100%;
    padding: 8px 12px;
    border: 1px solid #ccc;
    border-radius: 4px;
    font-size: 14px;
    box-sizing: border-box;
    margin-bottom: 16px;
  `;

  // Create button container
  const buttonContainer = document.createElement("div");
  buttonContainer.style.cssText = `
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  `;

  // Create Cancel button
  const cancelBtn = document.createElement("button");
  cancelBtn.textContent = "Cancel";
  cancelBtn.style.cssText = `
    padding: 8px 16px;
    border: 1px solid #ccc;
    border-radius: 4px;
    background: white;
    cursor: pointer;
    font-size: 14px;
  `;

  // Create Rename button
  const renameBtn = document.createElement("button");
  renameBtn.textContent = "Rename";
  renameBtn.style.cssText = `
    padding: 8px 16px;
    border: none;
    border-radius: 4px;
    background: #4285f4;
    color: white;
    cursor: pointer;
    font-size: 14px;
  `;

  // Assemble dialog
  buttonContainer.appendChild(cancelBtn);
  buttonContainer.appendChild(renameBtn);
  dialog.appendChild(title);
  dialog.appendChild(input);
  dialog.appendChild(buttonContainer);
  overlay.appendChild(dialog);
  document.body.appendChild(overlay);

  // Focus input and select text
  input.focus();
  input.select();

  // Handle rename
  const handleRename = () => {
    const newName = input.value.trim();
    if (newName) {
      // This function doesn't have access to the global map `tabNames`, which is needed to rename tabs.
      // Therefore, we are sending a message so that the registered listener can perform the rename operation.
      chrome.runtime.sendMessage({
        action: "renameTab",
        title: newName,
      });
    }
    document.removeEventListener("keydown", handleKeydown);
    overlay.remove();
  };

  // Handle cancel
  const handleCancel = () => {
    document.removeEventListener("keydown", handleKeydown);
    overlay.remove();
  };

  const handleKeydown = (e) => {
    if (e.key === "Enter") {
      handleRename();
    } else if (e.key === "Escape") {
      handleCancel();
    }
  };

  // Event listeners
  renameBtn.addEventListener("click", handleRename);
  cancelBtn.addEventListener("click", handleCancel);
  document.addEventListener("keydown", handleKeydown);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) {
      handleCancel();
    }
  });
}

// Listen for rename requests
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "renameTab" && sender.tab) {
    const tabId = sender.tab.id;
    const newTitle = message.title;

    // Store the custom name
    tabNames.set(tabId, newTitle);

    // Send message to content script to update the title
    chrome.tabs.sendMessage(tabId, {
      action: "updateTitle",
      title: newTitle,
    });
  }
});

// Clean up when tab is closed
chrome.tabs.onRemoved.addListener((tabId) => {
  tabNames.delete(tabId);
});

// Restore custom title when tab is updated (e.g., navigation)
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  const name = tabNames.get(tabId);
  if (name !== null && tab.title !== name) {
    chrome.tabs.sendMessage(tabId, {
      action: "updateTitle",
      title: name,
    });
  }
});
