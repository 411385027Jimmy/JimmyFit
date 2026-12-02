import { useEffect, useState } from 'react';
import { Camera, Pause, Play } from 'lucide-react';
import type { Exercise } from '../../types/fitness';

interface ExerciseDemoViewProps {
  exercise: Exercise;
}

interface Point {
  x: number;
  y: number;
}

interface StickPose {
  head: Point;
  shoulder: Point;
  elbow: Point;
  hand: Point;
  hip: Point;
  knee: Point;
  ankle: Point;
  barbell?: [Point, Point];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpPoint(p1: Point, p2: Point, t: number): Point {
  return { x: lerp(p1.x, p2.x, t), y: lerp(p1.y, p2.y, t) };
}

function getExercisePose(exercise: Exercise, phase: number): StickPose {
  // phase in [0, 1]: 0 = start/top, 1 = bottom/peak contraction
  const t = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);

  // 槓鈴俯身划船 / 單臂啞鈴划船：屈髖俯身 45° 拉槓動作
  if (
    exercise.id === 'ex-barbell-row' ||
    exercise.id === 'ex-dumbbell-row'
  ) {
    const ankle = { x: 146, y: 192 };
    const knee = { x: 152, y: 154 };
    const hip = { x: 126, y: 120 };
    const shoulder = { x: 184, y: 84 };
    const head = { x: 202, y: 74 };
    const hand = lerpPoint({ x: 186, y: 146 }, { x: 162, y: 112 }, t);
    const elbow = lerpPoint({ x: 185, y: 115 }, { x: 156, y: 84 }, t);
    return {
      head,
      shoulder,
      elbow,
      hand,
      hip,
      knee,
      ankle,
      barbell: [
        { x: hand.x - 24, y: hand.y },
        { x: hand.x + 24, y: hand.y },
      ],
    };
  }

  switch (exercise.archetype) {
    case 'SQUAT': {
      const hip = lerpPoint({ x: 160, y: 112 }, { x: 132, y: 150 }, t);
      const shoulder = lerpPoint({ x: 164, y: 66 }, { x: 156, y: 102 }, t);
      const head = { x: shoulder.x + 2, y: shoulder.y - 16 };
      const knee = lerpPoint({ x: 164, y: 152 }, { x: 186, y: 154 }, t);
      const ankle = { x: 162, y: 192 };
      const elbow = { x: shoulder.x - 10, y: shoulder.y + 18 };
      const hand = { x: shoulder.x - 2, y: shoulder.y - 2 };
      return {
        head,
        shoulder,
        elbow,
        hand,
        hip,
        knee,
        ankle,
        barbell: [
          { x: hand.x - 28, y: hand.y },
          { x: hand.x + 28, y: hand.y },
        ],
      };
    }

    case 'HINGE': {
      const hip = lerpPoint({ x: 156, y: 112 }, { x: 128, y: 116 }, t);
      const shoulder = lerpPoint({ x: 158, y: 64 }, { x: 196, y: 106 }, t);
      const head = lerpPoint({ x: 158, y: 48 }, { x: 210, y: 100 }, t);
      const knee = lerpPoint({ x: 158, y: 152 }, { x: 152, y: 154 }, t);
      const ankle = { x: 156, y: 192 };
      const elbow = lerpPoint({ x: 162, y: 92 }, { x: 192, y: 132 }, t);
      const hand = lerpPoint({ x: 164, y: 120 }, { x: 188, y: 160 }, t);
      return {
        head,
        shoulder,
        elbow,
        hand,
        hip,
        knee,
        ankle,
        barbell: [
          { x: hand.x - 24, y: hand.y },
          { x: hand.x + 24, y: hand.y },
        ],
      };
    }

    case 'HORIZONTAL_PUSH': {
      // Bench press / Push-up side profile
      const shoulder = { x: 126, y: 138 };
      const head = { x: 104, y: 134 };
      const hip = { x: 186, y: 142 };
      const knee = { x: 224, y: 144 };
      const ankle = { x: 230, y: 186 };
      const hand = lerpPoint({ x: 128, y: 80 }, { x: 128, y: 124 }, t);
      const elbow = lerpPoint({ x: 126, y: 108 }, { x: 138, y: 154 }, t);
      return {
        head,
        shoulder,
        elbow,
        hand,
        hip,
        knee,
        ankle,
        barbell: [
          { x: hand.x - 28, y: hand.y },
          { x: hand.x + 28, y: hand.y },
        ],
      };
    }

    case 'VERTICAL_PUSH': {
      const hip = { x: 160, y: 116 };
      const shoulder = { x: 160, y: 68 };
      const head = { x: 160, y: 50 };
      const knee = { x: 160, y: 154 };
      const ankle = { x: 160, y: 192 };
      const hand = lerpPoint({ x: 166, y: 66 }, { x: 160, y: 22 }, t);
      const elbow = lerpPoint({ x: 174, y: 92 }, { x: 162, y: 44 }, t);
      return {
        head,
        shoulder,
        elbow,
        hand,
        hip,
        knee,
        ankle,
        barbell: [
          { x: hand.x - 26, y: hand.y },
          { x: hand.x + 26, y: hand.y },
        ],
      };
    }

    case 'PULL': {
      // Pull-up / Row vertical pull simulation
      const shoulder = lerpPoint({ x: 160, y: 92 }, { x: 160, y: 60 }, t);
      const head = { x: 160, y: shoulder.y - 16 };
      const hip = { x: shoulder.x, y: shoulder.y + 48 };
      const knee = { x: hip.x + 6, y: hip.y + 34 };
      const ankle = { x: hip.x - 4, y: hip.y + 58 };
      const hand = { x: 160, y: 36 };
      const elbow = lerpPoint({ x: 164, y: 64 }, { x: 178, y: 78 }, t);
      return {
        head,
        shoulder,
        elbow,
        hand,
        hip,
        knee,
        ankle,
        barbell: [
          { x: 115, y: 36 },
          { x: 205, y: 36 },
        ],
      };
    }

    case 'ISOLATION':
    case 'CUSTOM':
    default: {
      const hip = { x: 156, y: 116 };
      const shoulder = { x: 156, y: 68 };
      const head = { x: 156, y: 50 };
      const knee = { x: 156, y: 154 };
      const ankle = { x: 156, y: 192 };
      const elbow = { x: 158, y: 102 };
      const hand = lerpPoint({ x: 162, y: 134 }, { x: 176, y: 74 }, t);
      return {
        head,
        shoulder,
        elbow,
        hand,
        hip,
        knee,
        ankle,
      };
    }
  }
}

export function ExerciseDemoView({ exercise }: ExerciseDemoViewProps) {
  const [isPlaying, setIsPlaying] = useState(true);
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      setPhase((prev) => (prev + dt * 0.42) % 1);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const pose = getExercisePose(exercise, phase);

  return (
    <div className="relative rounded-xl bg-[#0F1115] border border-white/10 overflow-hidden">
      {/* Top Overlay */}
      <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between z-10 pointer-events-none">
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] bg-black/60 text-zinc-200 border border-white/10 backdrop-blur-sm">
          <Camera className="w-3 h-3 text-emerald-400" />
          建議機位：{exercise.recommendedCameraAngle}
        </span>
        <button
          type="button"
          onClick={() => setIsPlaying((p) => !p)}
          aria-label={isPlaying ? '暫停動作示範' : '播放動作示範'}
          className="pointer-events-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-black/60 text-zinc-200 hover:text-white border border-white/10 cursor-pointer"
        >
          {isPlaying ? (
            <>
              <Pause className="w-3 h-3 text-emerald-400" />
              暫停
            </>
          ) : (
            <>
              <Play className="w-3 h-3 text-emerald-400 fill-current" />
              播放
            </>
          )}
        </button>
      </div>

      {/* Animated Biomechanical Stick Figure SVG */}
      <svg
        viewBox="0 0 320 216"
        className="w-full h-44 sm:h-48 block"
        role="img"
        aria-label={`${exercise.name} 動態姿勢示意圖`}
      >
        <defs>
          <radialGradient id={`glow-${exercise.id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(34,211,238,0.14)" />
            <stop offset="100%" stopColor="rgba(6,9,19,0)" />
          </radialGradient>
        </defs>

        {/* Grid & Floor */}
        <rect width="320" height="216" fill="#070b14" />
        <circle cx="160" cy="116" r="88" fill={`url(#glow-${exercise.id})`} />
        <line
          x1="24"
          y1="194"
          x2="296"
          y2="194"
          stroke="#1e293b"
          strokeWidth="1.5"
        />
        <line
          x1="160"
          y1="20"
          x2="160"
          y2="194"
          stroke="#1e293b"
          strokeWidth="1"
          strokeDasharray="4 4"
        />

        {/* Bench hint for horizontal push */}
        {exercise.archetype === 'HORIZONTAL_PUSH' && (
          <line
            x1="95"
            y1="150"
            x2="200"
            y2="150"
            stroke="#334155"
            strokeWidth="6"
            strokeLinecap="round"
          />
        )}

        {/* Barbell / Pull-up bar */}
        {pose.barbell && (
          <g>
            <line
              x1={pose.barbell[0].x}
              y1={pose.barbell[0].y}
              x2={pose.barbell[1].x}
              y2={pose.barbell[1].y}
              stroke="#94a3b8"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <circle cx={pose.barbell[0].x} cy={pose.barbell[0].y} r="4.5" fill="#22d3ee" />
            <circle cx={pose.barbell[1].x} cy={pose.barbell[1].y} r="4.5" fill="#22d3ee" />
          </g>
        )}

        {/* Skeleton Bones */}
        <g stroke="#10b981" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
          {/* Spine */}
          <line
            x1={pose.shoulder.x}
            y1={pose.shoulder.y}
            x2={pose.hip.x}
            y2={pose.hip.y}
          />
          {/* Thigh */}
          <line
            x1={pose.hip.x}
            y1={pose.hip.y}
            x2={pose.knee.x}
            y2={pose.knee.y}
          />
          {/* Shin */}
          <line
            x1={pose.knee.x}
            y1={pose.knee.y}
            x2={pose.ankle.x}
            y2={pose.ankle.y}
          />
        </g>

        {/* Arm Bones */}
        <g stroke="#22d3ee" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <line
            x1={pose.shoulder.x}
            y1={pose.shoulder.y}
            x2={pose.elbow.x}
            y2={pose.elbow.y}
          />
          <line
            x1={pose.elbow.x}
            y1={pose.elbow.y}
            x2={pose.hand.x}
            y2={pose.hand.y}
          />
        </g>

        {/* Head */}
        <circle
          cx={pose.head.x}
          cy={pose.head.y}
          r="11"
          fill="#0c1220"
          stroke="#22d3ee"
          strokeWidth="2.5"
        />

        {/* Keypoint Joint Markers */}
        {[pose.shoulder, pose.elbow, pose.hand, pose.hip, pose.knee, pose.ankle].map(
          (pt, idx) => (
            <circle
              key={idx}
              cx={pt.x}
              cy={pt.y}
              r="3.5"
              fill="#060913"
              stroke="#34d399"
              strokeWidth="2"
            />
          ),
        )}
      </svg>

      {/* Bottom Archetype Strip */}
      <div className="px-3 py-1.5 bg-slate-900/70 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-mono text-slate-400">
        <span>ARCHETYPE: {exercise.archetype}</span>
        <span className="text-emerald-400">BIOMECH DEMO</span>
      </div>
    </div>
  );
}
