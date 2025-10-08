let recordedFiles = [];
let recordingTabId = null;

// Hàm lưu file vào danh sách
function storeFile(file) {
  recordedFiles.push(file);
  // Gửi file đến popup nếu đang mở
  chrome.runtime.sendMessage({ action: "newFile", file });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("Tin nhắn:", { message, sender });

  if (message.action === "startRecording") {
    // Lấy tab hiện hoạt
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        console.log({ tabs });
        
      if (!tabs || tabs.length === 0) {
        sendResponse({
          success: false,
          error: "Không tìm thấy tab hiện hoạt.",
        });
        return;
      }
      const tabId = tabs[0].id;
      recordingTabId = tabId;

      // Lấy streamId từ tab
      chrome.tabCapture.getMediaStreamId(
        { consumerTabId: tabId },
        (streamId) => {
          if (chrome.runtime.lastError || !streamId) {
            console.error(
              "Lỗi khi lấy streamId:",
              chrome.runtime.lastError?.message
            );
            sendResponse({
              success: false,
              error:
                chrome.runtime.lastError?.message ||
                "Không thể lấy streamId từ tab.",
            });
            return;
          }

          // Chèn content script vào tab
          chrome.scripting.executeScript(
            {
              target: { tabId: tabId },
              files: ["content.js"],
            },
            () => {
              if (chrome.runtime.lastError) {
                console.error(
                  "Lỗi khi chèn content script:",
                  chrome.runtime.lastError.message
                );
                sendResponse({
                  success: false,
                  error: chrome.runtime.lastError.message,
                });
                return;
              }

              // Gửi streamId đến content script
              chrome.tabs.sendMessage(
                tabId,
                { action: "startRecording", streamId },
                (response) => {
                  if (chrome.runtime.lastError) {
                    console.error(
                      "Lỗi khi gửi tin nhắn đến content script:",
                      chrome.runtime.lastError.message
                    );
                    sendResponse({
                      success: false,
                      error: chrome.runtime.lastError.message,
                    });
                    return;
                  }
                  sendResponse({ success: true });
                }
              );
            }
          );
        }
      );
    });
    return true;
  } else if (message.action === "stopRecording") {
    if (!recordingTabId) {
      sendResponse({
        success: false,
        error: "Không có bản ghi nào đang chạy.",
      });
      return true;
    }
    chrome.tabs.sendMessage(
      recordingTabId,
      { action: "stopRecording" },
      (response) => {
        if (chrome.runtime.lastError) {
          console.error(
            "Lỗi khi gửi tin nhắn dừng ghi:",
            chrome.runtime.lastError.message
          );
          sendResponse({
            success: false,
            error: chrome.runtime.lastError.message,
          });
          return;
        }
        recordingTabId = null;
        sendResponse({ success: true });
      }
    );
    return true;
  } else if (message.action === "storeFile") {
    storeFile(message.file);
    sendResponse({ success: true });
  } else if (message.action === "getFiles") {
    sendResponse({ success: true, files: recordedFiles });
  } else if (message.action === "recordingStarted") {
    sendResponse({ success: true });
  } else if (message.action === "recordingStopped") {
    recordingTabId = null;
    chrome.runtime.sendMessage({ action: "recordingStopped" });
    sendResponse({ success: true });
  } else if (message.action === "recordingError") {
    recordingTabId = null;
    chrome.runtime.sendMessage({
      action: "recordingError",
      error: message.error,
    });
    sendResponse({ success: true });
  }
  return true;
});
