import { useState, useRef, useCallback } from "react";
import reactLogo from "./assets/react.svg";
import viteLogo from "./assets/vite.svg";
import heroImg from "./assets/hero.png";
import "./App.css";
import HandTrackingWrapper from "./handWrapper";

// How close (in % of screen height) the fingertip must be to the button center
const HIT_RADIUS = 0.1; // 10% of screen height/width

function App() {
  const [count, setCount] = useState(0);
  const [ripple, setRipple] = useState(false); // visual flash on tap
  const buttonRef = useRef(null);

  // Gesture state — track per-frame whether finger was "up" or "down"
  const gestureState = useRef({
    wasDown: false, // was fingertip below knuckle last frame?
    wasOver: false, // was fingertip over the button last frame?
  });

  const triggerCount = useCallback(() => {
    setCount((c) => c + 1);
    setRipple(true);
    setTimeout(() => setRipple(false), 400);
  }, []);

  const onHands = useCallback(
    (results) => {
      if (!buttonRef.current) return;
      const btn = buttonRef.current;

      // Get button center in normalized 0–1 screen coords
      const rect = btn.getBoundingClientRect();
      const sw = window.innerWidth;
      const sh = window.innerHeight;
      const btnCX = (rect.left + rect.width / 2) / sw;
      const btnCY = (rect.top + rect.height / 2) / sh;

      const landmarks = results.multiHandLandmarks?.[0];
      if (!landmarks) {
        gestureState.current.wasDown = false;
        gestureState.current.wasOver = false;
        return;
      }

      // landmark 8 = index fingertip, landmark 6 = index middle joint (PIP)
      const tip = landmarks[8];
      const pip = landmarks[6];

      // Mirror X because canvas is scaleX(-1)
      const tipX = 1 - tip.x;
      const tipY = tip.y;

      // Is fingertip over the button? (within HIT_RADIUS)
      const dx = Math.abs(tipX - btnCX);
      const dy = Math.abs(tipY - btnCY);
      const isOver = dx < HIT_RADIUS && dy < HIT_RADIUS;

      // "Bell press" = fingertip Y is GREATER than PIP joint Y (tip curled down)
      // In MediaPipe, Y increases downward, so tip.y > pip.y means bent down
      const isDown = tip.y > pip.y + 0.02; // small threshold to avoid noise

      const prev = gestureState.current;

      // Fire on the DOWN → UP transition while hovering over button
      // (like releasing a bell press)
      if (isOver && prev.wasDown && !isDown) {
        triggerCount();
      }

      gestureState.current = { wasDown: isDown, wasOver: isOver };
    },
    [triggerCount],
  );

  return (
    <>
      <HandTrackingWrapper onHands={onHands}>
        <section id="center">
          <div className="hero">
            <img
              src={heroImg}
              className="base"
              width="170"
              height="179"
              alt=""
            />
            <img src={reactLogo} className="framework" alt="React logo" />
            <img src={viteLogo} className="vite" alt="Vite logo" />
          </div>
          <div>
            <h1>Get started</h1>
            <p>
              Edit <code>src/App.jsx</code> and save to test <code>HMR</code>
            </p>
          </div>

          {/* Count button — ref attached for position detection */}
          <button
            ref={buttonRef}
            type="button"
            className="counter"
            onClick={() => setCount((c) => c + 1)}
            style={{
              transition: "transform 0.15s, box-shadow 0.15s",
              transform: ripple ? "scale(0.93)" : "scale(1)",
              boxShadow: ripple ? "0 0 0 6px rgba(0,229,255,0.35)" : "none",
            }}
          >
            Count is {count}
          </button>

          {/* Hint label */}
          <p
            style={{
              fontSize: 11,
              color: "#ffffff44",
              marginTop: 6,
              letterSpacing: "0.05em",
            }}
          >
            ☝ hover finger over button &amp; curl down to count
          </p>
        </section>

        <div className="ticks"></div>

        <section id="next-steps">
          <div id="docs">
            <svg className="icon" role="presentation" aria-hidden="true">
              <use href="/icons.svg#documentation-icon"></use>
            </svg>
            <h2>Documentation</h2>
            <p>Your questions, answered</p>
            <ul>
              <li>
                <a href="https://vite.dev/" target="_blank">
                  <img className="logo" src={viteLogo} alt="" />
                  Explore Vite
                </a>
              </li>
              <li>
                <a href="https://react.dev/" target="_blank">
                  <img className="button-icon" src={reactLogo} alt="" />
                  Learn more
                </a>
              </li>
            </ul>
          </div>
          <div id="social">
            <svg className="icon" role="presentation" aria-hidden="true">
              <use href="/icons.svg#social-icon"></use>
            </svg>
            <h2>Connect with us</h2>
            <p>Join the Vite community</p>
            <ul>
              <li>
                <a href="https://github.com/vitejs/vite" target="_blank">
                  <svg
                    className="button-icon"
                    role="presentation"
                    aria-hidden="true"
                  >
                    <use href="/icons.svg#github-icon"></use>
                  </svg>
                  GitHub
                </a>
              </li>
              <li>
                <a href="https://chat.vite.dev/" target="_blank">
                  <svg
                    className="button-icon"
                    role="presentation"
                    aria-hidden="true"
                  >
                    <use href="/icons.svg#discord-icon"></use>
                  </svg>
                  Discord
                </a>
              </li>
            </ul>
          </div>
        </section>

        <div className="ticks"></div>
        <section id="spacer"></section>
      </HandTrackingWrapper>
    </>
  );
}

export default App;
