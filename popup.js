document.getElementById("startBtn").addEventListener("click", () => {
  chrome.runtime.sendMessage({ action: "startRecording" }, (response) => {
    if (response.success) {
      document.getElementById("startBtn").disabled = true;
      document.getElementById("stopBtn").disabled = false;
    } else {
      alert(response.error || "Không thể bắt đầu ghi âm.");
    }
  });
});

document.getElementById("stopBtn").addEventListener("click", () => {
  chrome.runtime.sendMessage({ action: "stopRecording" }, (response) => {
    if (response.success) {
      document.getElementById("startBtn").disabled = false;
      document.getElementById("stopBtn").disabled = true;
    } else {
      alert(response.error || "Không thể dừng ghi âm.");
    }
  });
});

chrome.runtime.onMessage.addListener((message) => {
  if (message.action === "newFile") {
    const { file } = message;
    const a = document.createElement("a");
    a.href = file.url;
    a.download = file.filename;
    a.innerHTML = file.displayText;
    document.getElementById("recordingsList").appendChild(a);
  } else if (message.action === "recordingStopped") {
    document.getElementById("startBtn").disabled = false;
    document.getElementById("stopBtn").disabled = true;
  } else if (message.action === "recordingError") {
    alert(message.error || "Lỗi khi ghi âm.");
    document.getElementById("startBtn").disabled = false;
    document.getElementById("stopBtn").disabled = true;
  }
});

document.addEventListener("DOMContentLoaded", () => {
  chrome.runtime.sendMessage({ action: "getFiles" }, (response) => {
    if (response.success && response.files) {
      response.files.forEach((file) => {
        const a = document.createElement("a");
        a.href = file.url;
        a.download = file.filename;
        a.innerHTML = file.displayText;
        document.getElementById("recordingsList").appendChild(a);
      });
    }
  });
});
