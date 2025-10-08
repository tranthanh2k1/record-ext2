let mediaRecorder;
let recordedChunks = [];
let startTime;
let chunkIndex = 0;
const CHUNK_INTERVAL = 5000; // 5 giây
let isRecording = false;
console.log('ưerwrw');


// Hàm gửi file đến dịch vụ chuyển giọng nói
async function sendToTranscriptionServer(blob, filename) {
  const reader = new FileReader();
  return new Promise((resolve, reject) => {
    reader.onload = async () => {
      const base64String = reader.result.replace("data:audio/webm;base64,", "");
      try {
        const response = await fetch(
          "https://transcribe.coquan.vn/transcribe",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              sources: base64String,
              model: "large",
              data_base64: true,
            }),
          }
        );
        const data = await response.json();
        console.log(`Phản hồi chuyển giọng cho ${filename}:`, data);
        resolve(data);
      } catch (error) {
        console.error(`Lỗi chuyển giọng cho ${filename}:`, error);
        reject(error);
      }
    };
    reader.readAsDataURL(blob);
  });
}

// Hàm tạo file âm thanh
function createAudioFile(startSeconds, endSeconds) {
  const blob = new Blob(recordedChunks, { type: "audio/webm" });
  const url = URL.createObjectURL(blob);
  const file = {
    url,
    filename: `tab_recording_${startSeconds}s_to_${endSeconds.toFixed(
      1
    )}s.webm`,
    displayText: `Tải xuống đoạn ghi (${startSeconds}s - ${endSeconds.toFixed(
      1
    )}s)`,
  };

  // Gửi file đến background.js để lưu trữ
  chrome.runtime.sendMessage({ action: "storeFile", file }, (response) => {
    if (!response.success) {
      console.error("Lỗi khi lưu file:", response.error);
    }
  });

  return file;
}

// Hàm bắt đầu ghi âm
function startRecording(streamId) {
  if (isRecording) {
    console.log("Đang ghi âm.");
    return;
  }

  navigator.mediaDevices
    .getUserMedia({
      audio: {
        mandatory: {
          chromeMediaSource: "tab",
          chromeMediaSourceId: streamId,
        },
      },
    })
    .then((stream) => {
      startTime = Date.now();
      chunkIndex = 0;
      isRecording = true;
      mediaRecorder = new MediaRecorder(stream, { mimeType: "audio/webm" });

      mediaRecorder.ondataavailable = async (e) => {
        if (e.data.size > 0) {
          recordedChunks.push(e.data);
          const startSeconds = chunkIndex * (CHUNK_INTERVAL / 1000);
          const endSeconds = startSeconds + CHUNK_INTERVAL / 1000;
          const file = createAudioFile(startSeconds, endSeconds);
          await sendToTranscriptionServer(
            new Blob(recordedChunks, { type: "audio/webm" }),
            file.filename
          );
          chunkIndex++;
          recordedChunks = [];
        }
      };

      mediaRecorder.onstop = () => {
        if (recordedChunks.length > 0) {
          const startSeconds = chunkIndex * (CHUNK_INTERVAL / 1000);
          const endSeconds =
            startSeconds + ((Date.now() - startTime) % CHUNK_INTERVAL) / 1000;
          createAudioFile(startSeconds, endSeconds);
          recordedChunks = [];
        }
        stream.getTracks().forEach((track) => track.stop());
        isRecording = false;
        chrome.runtime.sendMessage({ action: "recordingStopped" });
      };

      mediaRecorder.start(CHUNK_INTERVAL);
      chrome.runtime.sendMessage({ action: "recordingStarted" });
    })
    .catch((error) => {
      console.error("Lỗi khi lấy luồng âm thanh:", error);
      chrome.runtime.sendMessage({
        action: "recordingError",
        error: error.message || "Không thể ghi âm thanh từ tab.",
      });
    });
}

// Xử lý tin nhắn từ background.js
chrome.runtime.onMessage.addListener((message) => {
  if (message.action === "startRecording") {
    startRecording(message.streamId);
  } else if (message.action === "stopRecording") {
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.stop();
    }
  }
});
