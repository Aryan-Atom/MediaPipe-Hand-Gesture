/**
 * HandTrackingWrapper — MediaPipe Hands skeleton + pointer overlay
 *
 * Usage:
 *   import HandTrackingWrapper from './HandTrackingWrapper';
 *
 *   <HandTrackingWrapper>
 *     <YourApp />
 *   </HandTrackingWrapper>
 *
 * Props:
 *   showSkeleton   {boolean}  — draw bone lines          (default: true)
 *   showDots       {boolean}  — draw landmark dots        (default: true)
 *   showPointer    {boolean}  — draw index-finger pointer (default: true)
 *   opacity        {number}   — overlay opacity 0–1       (default: 0.85)
 *   onHands        {function} — callback(results) for raw MediaPipe data
 *   children                  — your wrapped app/component
 */

import { useEffect, useRef, useState, useCallback } from "react";

const HAND_CONNECTIONS = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4], // thumb
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8], // index
  [0, 9],
  [9, 10],
  [10, 11],
  [11, 12], // middle
  [0, 13],
  [13, 14],
  [14, 15],
  [15, 16], // ring
  [0, 17],
  [17, 18],
  [18, 19],
  [19, 20], // pinky
  [5, 9],
  [9, 13],
  [13, 17], // palm knuckles
];

const HAND_COLORS = {
  Left: { bone: "#00e5ff", dot: "#ffffff", pointer: "#00e5ff" },
  Right: { bone: "#ff4081", dot: "#ffffff", pointer: "#ff4081" },
};

function drawHand(ctx, landmarks, handedness, opts) {
  const { showSkeleton, showDots, showPointer } = opts;
  const colors = HAND_COLORS[handedness] || HAND_COLORS.Right;
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;

  const px = (lm) => lm.x * W;
  const py = (lm) => lm.y * H;

  // — bones
  if (showSkeleton) {
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = colors.bone;
    ctx.shadowColor = colors.bone;
    ctx.shadowBlur = 8;
    for (const [a, b] of HAND_CONNECTIONS) {
      ctx.beginPath();
      ctx.moveTo(px(landmarks[a]), py(landmarks[a]));
      ctx.lineTo(px(landmarks[b]), py(landmarks[b]));
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  }

  // — landmark dots
  if (showDots) {
    for (let i = 0; i < landmarks.length; i++) {
      const isFingerTip = [4, 8, 12, 16, 20].includes(i);
      const r = isFingerTip ? 6 : 4;
      ctx.beginPath();
      ctx.arc(px(landmarks[i]), py(landmarks[i]), r, 0, Math.PI * 2);
      ctx.fillStyle = isFingerTip ? colors.bone : colors.dot;
      ctx.shadowColor = isFingerTip ? colors.bone : "transparent";
      ctx.shadowBlur = isFingerTip ? 12 : 0;
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  // — index-finger pointer ripple at tip (landmark 8)
  if (showPointer) {
    const tip = landmarks[8];
    const x = px(tip),
      y = py(tip);

    // outer ripple ring
    ctx.beginPath();
    ctx.arc(x, y, 18, 0, Math.PI * 2);
    ctx.strokeStyle = colors.pointer;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // inner filled circle
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fillStyle = colors.pointer;
    ctx.shadowColor = colors.pointer;
    ctx.shadowBlur = 20;
    ctx.fill();
    ctx.shadowBlur = 0;

    // cross-hair lines
    ctx.strokeStyle = colors.pointer;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.moveTo(x - 24, y);
    ctx.lineTo(x - 10, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 10, y);
    ctx.lineTo(x + 24, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - 24);
    ctx.lineTo(x, y - 10);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y + 10);
    ctx.lineTo(x, y + 24);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

export default function HandTrackingWrapper({
  children,
  showSkeleton = true,
  showDots = true,
  showPointer = true,
  opacity = 0.85,
  onHands,
}) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const handsRef = useRef(null);
  const cameraRef = useRef(null);
  const animRef = useRef(null);

  const [status, setStatus] = useState("init"); // init | loading | active | error | no-camera
  const [errorMsg, setErrorMsg] = useState("");
  const [handsDetected, setHandsDetected] = useState(0);
  const [enabled, setEnabled] = useState(true);

  const optsRef = useRef({ showSkeleton, showDots, showPointer });
  useEffect(() => {
    optsRef.current = { showSkeleton, showDots, showPointer };
  }, [showSkeleton, showDots, showPointer]);

  const onResults = useCallback(
    (results) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const count = results.multiHandLandmarks?.length ?? 0;
      setHandsDetected(count);

      if (count > 0) {
        for (let i = 0; i < count; i++) {
          const landmarks = results.multiHandLandmarks[i];
          const handedness = results.multiHandedness?.[i]?.label ?? "Right";
          drawHand(ctx, landmarks, handedness, optsRef.current);
        }
      }

      onHands?.(results);
    },
    [onHands],
  );

  useEffect(() => {
    if (!enabled) return;

    let stopped = false;

    async function init() {
      setStatus("loading");

      // Dynamically load MediaPipe from CDN
      if (!window.Hands) {
        await new Promise((resolve, reject) => {
          const s = document.createElement("script");
          s.src = "https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js";
          s.crossOrigin = "anonymous";
          s.onload = resolve;
          s.onerror = () => reject(new Error("Failed to load MediaPipe Hands"));
          document.head.appendChild(s);
        });
      }

      if (!window.Camera && !window.Camera) {
        await new Promise((resolve, reject) => {
          const s = document.createElement("script");
          s.src =
            "https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js";
          s.crossOrigin = "anonymous";
          s.onload = resolve;
          s.onerror = () =>
            reject(new Error("Failed to load MediaPipe Camera Utils"));
          document.head.appendChild(s);
        });
      }

      if (stopped) return;

      const hands = new window.Hands({
        locateFile: (file) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
      });

      hands.setOptions({
        maxNumHands: 2,
        modelComplexity: 1,
        minDetectionConfidence: 0.7,
        minTrackingConfidence: 0.5,
      });

      hands.onResults(onResults);
      handsRef.current = hands;

      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
      } catch (e) {
        setStatus("no-camera");
        setErrorMsg("Camera permission denied or unavailable.");
        return;
      }

      if (stopped) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      const video = videoRef.current;
      video.srcObject = stream;
      video.onloadedmetadata = () => {
        video.play();
      };

      const camera = new window.Camera(video, {
        onFrame: async () => {
          if (canvasRef.current) {
            canvasRef.current.width = video.videoWidth || 640;
            canvasRef.current.height = video.videoHeight || 480;
          }
          await hands.send({ image: video });
        },
        width: 1280,
        height: 720,
      });

      cameraRef.current = camera;
      camera.start();
      setStatus("active");
    }

    init().catch((err) => {
      setStatus("error");
      setErrorMsg(err.message);
    });

    return () => {
      stopped = true;
      cameraRef.current?.stop();
      handsRef.current?.close();
      if (videoRef.current?.srcObject) {
        videoRef.current.srcObject.getTracks().forEach((t) => t.stop());
        videoRef.current.srcObject = null;
      }
      if (canvasRef.current) {
        const ctx = canvasRef.current.getContext("2d");
        ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      }
      setHandsDetected(0);
      setStatus("init");
    };
  }, [enabled, onResults]);

  const toggleEnabled = () => setEnabled((v) => !v);

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      {/* ── Your wrapped app renders here, fully unaffected ── */}
      {children}

      {/* ── Hidden video element for MediaPipe feed ── */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          opacity: 0,
          pointerEvents: "none",
          zIndex: -1,
        }}
      />

      {/* ── Skeleton / pointer overlay canvas ── */}
      <canvas
        ref={canvasRef}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          pointerEvents: "none",
          opacity: enabled ? opacity : 0,
          transition: "opacity 0.3s ease",
          zIndex: 9999,
          transform: "scaleX(-1)", // mirror so it feels natural
        }}
      />

      {/* ── HUD badge ── */}
      <div
        style={{
          position: "absolute",
          bottom: 16,
          right: 16,
          display: "flex",
          flexDirection: "column",
          gap: 6,
          zIndex: 10000,
          pointerEvents: "auto",
          fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
        }}
      >
        {/* status pill */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            background: "rgba(0,0,0,0.62)",
            backdropFilter: "blur(8px)",
            border: `1px solid ${status === "active" ? "#00e5ff44" : "#ffffff22"}`,
            borderRadius: 99,
            padding: "5px 12px",
            fontSize: 11,
            color: "#ffffffcc",
            letterSpacing: "0.05em",
            userSelect: "none",
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: "50%",
              flexShrink: 0,
              background:
                status === "active"
                  ? "#00e5ff"
                  : status === "loading"
                    ? "#ffcc00"
                    : status === "error" || status === "no-camera"
                      ? "#ff4444"
                      : "#888",
              boxShadow: status === "active" ? "0 0 8px #00e5ff" : "none",
              animation:
                status === "loading" ? "hud-pulse 1s infinite" : "none",
            }}
          />
          {status === "active"
            ? `${handsDetected} hand${handsDetected !== 1 ? "s" : ""} detected`
            : status === "loading"
              ? "initialising…"
              : status === "error" || status === "no-camera"
                ? errorMsg || "error"
                : "off"}
        </div>

        {/* toggle button */}
        <button
          onClick={toggleEnabled}
          style={{
            background: "rgba(0,0,0,0.62)",
            backdropFilter: "blur(8px)",
            border: `1px solid ${enabled ? "#00e5ff44" : "#ffffff22"}`,
            borderRadius: 99,
            padding: "5px 12px",
            fontSize: 11,
            color: enabled ? "#00e5ff" : "#ffffff88",
            letterSpacing: "0.05em",
            cursor: "pointer",
            transition: "all 0.2s",
          }}
        >
          {enabled ? "◼ disable" : "◉ enable"} tracking
        </button>
      </div>

      {/* Color legend */}
      {status === "active" && (
        <div
          style={{
            position: "absolute",
            bottom: 16,
            left: 16,
            display: "flex",
            gap: 12,
            zIndex: 10000,
            fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
            fontSize: 10,
            color: "#ffffffaa",
            background: "rgba(0,0,0,0.5)",
            backdropFilter: "blur(8px)",
            borderRadius: 99,
            padding: "5px 14px",
            letterSpacing: "0.05em",
            userSelect: "none",
          }}
        >
          <span>
            <span style={{ color: "#00e5ff" }}>◈</span> Left
          </span>
          <span>
            <span style={{ color: "#ff4081" }}>◈</span> Right
          </span>
        </div>
      )}

      <style>{`
        @keyframes hud-pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}</style>
    </div>
  );
}
