// The site: fixed WebGL stage + native scroll column driving the camera rig.
// Sections: hero, project stations (from stations.ts, single source of truth),
// off the clock, contact.
import { Component, ReactNode, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import RobotModel from './three/RobotModel';
import Stage from './three/Stage';
import Effects from './three/Effects';
import CameraRig from './three/CameraRig';
import { detectTier, prefersReducedMotion } from './three/quality';
import type { PaletteMode } from './three/materials';
import { stations, links, offClock, contact, k1Highlights, Region } from './data/stations';
import { recordSections, phone, RecordSectionData } from './data/resume';

type ScrollStation = (typeof stations)[number];

const SECTIONS = 1 + stations.length + recordSections.length + 2;

// Catches any failure inside the WebGL stage (GLB decode error, lost context,
// Three.js init failure) so the whole page never blanks out. On error we fall
// back to the static robot poster + body-mapped cards instead of a dead canvas.
class StageErrorBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error('[stage] robot render failed, using static fallback:', error);
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

// Per-section scroll mapping: measures actual .panel offsets so sections of
// unequal height (the record dossiers) stay aligned with camera keyframes.
function useScrollProgress(reduced: boolean) {
  const progress = useRef(0);
  const [section, setSection] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const panels = () => Array.from(document.querySelectorAll<HTMLElement>('.panel'));
    const onScroll = () => {
      const els = panels();
      if (!els.length) return;
      const y = window.scrollY + window.innerHeight / 2;
      let idx = 0;
      let frac = 0;
      for (let i = 0; i < els.length; i++) {
        const top = els[i].offsetTop;
        const h = els[i].offsetHeight || 1;
        if (y >= top && y < top + h) {
          idx = i;
          frac = (y - top) / h;
          break;
        }
        if (y >= top + h) idx = i + (i === els.length - 1 ? 1 : 0);
      }
      // Sampling at viewport center: a section is "reached" when centered,
      // so shift by half a section to land keyframe i exactly at center of i.
      const pos = Math.max(0, Math.min(idx + frac - 0.5, SECTIONS - 1));
      progress.current = pos / (SECTIONS - 1);
      setSection(Math.round(pos));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [reduced]);
  return { progress, section };
}

function RecordCard({ data, active }: { data: RecordSectionData; active: boolean }) {
  return (
    <div className={`card wide center-h ${active ? 'active' : ''}`}>
      <div className="card-hud">
        <span className="card-region">{data.hud}</span>
      </div>
      <h2>{data.title}</h2>
      {data.groups.map((g) => (
        <div className="rec-group" key={g.heading}>
          <div className="rec-heading">{g.heading}</div>
          {g.entries.map((e) => (
            <div className={`rec-entry ${e.featured ? 'featured' : ''}`} key={e.role}>
              <div className="rec-role">
                {e.role} <span className="rec-org">· {e.org}</span>
              </div>
              <div className="rec-meta">{e.meta}</div>
              {e.lines.map((l, i) => (
                <p key={i}>{l}</p>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function StationCard({ s, active }: { s: ScrollStation; active: boolean }) {
  const pending = s.phase === 'in-progress' || s.phase === 'planned';
  const badge = s.phase === 'in-progress' ? 'In progress' : s.phase === 'planned' ? 'Planned' : null;
  return (
    <div className={`card ${s.side} ${pending ? 'planned' : ''} ${active ? 'active' : ''}`}>
      <div className="card-index" aria-hidden="true">{s.no.replace('PRJ-', '')}</div>
      <div className="card-hud">
        <span className="card-no">{s.no}</span>
        <span className="card-region">{s.hud}</span>
        {badge && (
          <span className="card-status" role="status">
            {badge}
          </span>
        )}
      </div>
      <h2>{s.title}</h2>
      <div className="card-anatomy">{s.anatomy}</div>
      <p>{s.blurb}</p>
      {s.progress && (
        <div className="card-progress">
          <span className="card-progress-label">Progress</span>
          {s.progress}
        </div>
      )}
      {s.metric && <div className="card-metric">{s.metric}</div>}
      {s.media?.type === 'video' && (
        <video
          src={s.media.src}
          poster={s.media.poster}
          muted
          loop
          playsInline
          controls
          preload="none"
          aria-label={`${s.title} demonstration`}
        />
      )}
      {s.id === 'humanoidrl' && (
        <div className="card-gallery">
          <figure>
            <video src="/media/k1-sim-push.mp4" poster="/media/k1-sim-push-poster.jpg"
              muted loop playsInline controls preload="none" aria-label="Booster K1 simulated push recovery" />
            <figcaption>Simulated push recovery</figcaption>
          </figure>
          <figure>
            <video src="/media/k1-hw-dr.mp4" poster="/media/k1-hw-dr-poster.jpg"
              muted loop playsInline controls preload="none" aria-label="Booster K1 physical robot push test" />
            <figcaption>Physical robot push test</figcaption>
          </figure>
        </div>
      )}
      {s.media?.type === 'image' && (
        <img src={s.media.src} alt={s.media.alt ?? `${s.title} preview`} loading="lazy" />
      )}
      <div className="card-tags">
        {s.tags.map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
      {s.demo && <a className="card-link case" href={s.demo}>Watch demo →</a>}
      {s.caseStudy && (
        <a className="card-link case" href={s.caseStudy}>
          {s.id === 'humanoidrl' ? 'Read the case study →' : 'Technical notes →'}
        </a>
      )}
      {s.link ? (
        <a className="card-link" href={s.link} target="_blank" rel="noopener noreferrer">
          {s.id === 'humanoidrl' ? 'Source code ↗' : 'View project ↗'}
        </a>
      ) : s.caseStudy ? null : pending ? (
        <span className="card-link pending">
          {s.phase === 'planned' ? 'Planned · not yet built' : 'In progress · repo coming'}
        </span>
      ) : s.linkNote ? (
        <span className="card-link note">{s.linkNote}</span>
      ) : null}
    </div>
  );
}

function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export default function App() {
  const tier = useMemo(detectTier, []);
  const reduced = useMemo(prefersReducedMotion, []);
  const hasWebGL = useMemo(webglAvailable, []);
  const [modelReady, setModelReady] = useState(false);
  const [robotFailed, setRobotFailed] = useState(false);
  const [mode] = useState<PaletteMode>('light'); // palette swappable here
  const { progress, section } = useScrollProgress(reduced);
  const mouse = useRef({ x: 0, y: 0 });
  const focus = useRef(new THREE.Vector3(0, 0.8, 0));
  const [dofClose, setDofClose] = useState(false);

  // active station: sections 1..8
  const activeStation: ScrollStation | null =
    section >= 1 && section <= stations.length ? stations[section - 1] : null;
  const activeRegion: Region | null = activeStation?.region ?? null;

  useEffect(() => {
    if (reduced || tier === 'low') return;
    const onMove = (e: MouseEvent) => {
      mouse.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [reduced, tier]);

  // No load-timeout watchdog here on purpose. A timer cannot tell "slow" from
  // "broken": on a slow connection the 4.4 MB GLB plus Draco decode can easily
  // outrun any fixed deadline, and tripping it swapped the working robot for the
  // static poster permanently, with no recovery once the model finished. The
  // fallback is now driven only by real signals: no WebGL context, or an actual
  // error caught by StageErrorBoundary. Until then the poster covers the stage.

  // Static view when WebGL is unavailable OR the interactive robot failed to load.
  // Either way we keep the poster + body-mapped cards so the concept survives.
  const staticView = !hasWebGL || robotFailed;

  const BASE = import.meta.env.BASE_URL;

  return (
    <div className={`site ${staticView ? 'static' : ''}`} data-mode={mode}>
      {staticView && (
        <div className="stage-fixed stage-fallback">
          <img
            className="hero-poster"
            src={`${BASE}poster.jpg`}
            alt="Unitree G1 humanoid robot. Projects are mapped to its body regions in the cards below."
          />
        </div>
      )}
      {!staticView && (
      <StageErrorBoundary onError={() => setRobotFailed(true)}>
      <div className="stage-fixed">
        {!modelReady && <img className="hero-poster" src={`${BASE}poster.jpg`} alt="" />}
        <Canvas
          shadows
          dpr={tier === 'low' ? [1, 1.5] : [1, 2]}
          camera={{ position: [0, 1.0, 3.1], fov: 35, near: 0.05, far: 60 }}
          gl={{
            antialias: tier === 'low',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.0,
            powerPreference: 'high-performance',
          }}
          frameloop={reduced ? 'demand' : 'always'}
        >
          <Suspense fallback={null}>
            <Stage mode={mode} tier={tier} />
            <RobotModel
              activeRegion={activeRegion}
              idle={false}
              onReady={() => setModelReady(true)}
            />
            <Effects tier={tier} focusTarget={focus.current} dofEnabled={dofClose && !reduced} />
          </Suspense>
          <CameraRig
            progress={progress}
            mouse={mouse}
            parallax={!reduced && tier !== 'low'}
            frozen={reduced}
            onFocusChange={(t, d) => {
              focus.current.copy(t);
              const close = d < 0.7;
              if (close !== dofClose) setDofClose(close);
            }}
          />
        </Canvas>
      </div>
      </StageErrorBoundary>
      )}

      {/* HUD: name + status left/center, persistent actions right */}
      <header className="hud">
        <div className="hud-name">HRIDIK HINGORANI</div>
        <div className="hud-status">
          {activeStation ? `${activeStation.no} · ${activeStation.hud}` : 'DIAGNOSTIC MODE'}
        </div>
        <nav className="hud-actions" aria-label="Site">
          <a href="/k1.html">K1 case study</a>
          <a href="/projects.html">Notes</a>
          <a href={links.github}>GitHub</a>
          <a href={links.linkedin}>LinkedIn</a>
          <a href={links.resume} target="_blank" rel="noopener noreferrer">Resume ↓</a>
          <a href={`mailto:${links.email}`}>Contact</a>
        </nav>
      </header>

      {/* scroll column */}
      <main className="scroll-col" id="main">
        <section className="panel hero">
          <div className="hero-copy">
            <p className="hero-kicker">Robotics · Reinforcement Learning · Control Systems</p>
            <h1>Hridik Hingorani</h1>
            <p className="hero-role">
              Computer Engineering at UIUC, Mathematics minor, graduating May 2027. I train humanoid
              policies in simulation, run them on real robots, and write the feedback controllers underneath.
            </p>
            <div className="hero-feature">
              <a className="hero-feature-title" href="/k1.html">
                Featured: sim-to-real push recovery on the Booster K1 humanoid →
              </a>
              <ul className="hero-stats" aria-label="Research highlights">
                {k1Highlights.map((h) => (
                  <li key={h.value}>
                    <span className="hs-k">{h.label}</span>
                    <span className="hs-v">{h.value}</span>
                    <span className="hs-c">{h.caption}</span>
                  </li>
                ))}
              </ul>
              <div className="hero-links">
                <a href="/k1.html#hardware">Hardware video</a>
                <a href="https://github.com/HridikH/k1-push-recovery" target="_blank" rel="noopener noreferrer">Code ↗</a>
                <a href="/projects.html">Engineering notes</a>
                <a href="/projects.html#skills">Skills</a>
                <a href={links.resume} target="_blank" rel="noopener noreferrer">Resume ↓</a>
                <a href={`mailto:${links.email}`}>Contact</a>
              </div>
            </div>
            <p className="hero-sub">
              Projects are mapped to the robot from head to toe. Scroll to explore.
            </p>
            <p className="hero-note">
              {staticView
                ? 'Static view: the interactive robot could not load. Projects are mapped head to toe below.'
                : 'The render is a Unitree G1 model, used here for visualization.'}
            </p>
            <div className="scroll-cue">▼</div>
          </div>
        </section>

        {stations.map((s, i) => (
          <section className="panel" id={s.id} key={s.id}>
            {i === 0 && <span id="projects" />}
            {s.id === 'glasses' && <span id="highlights" />}
            <StationCard s={s} active={section === i + 1} />
          </section>
        ))}

        {recordSections.map((r, i) => (
          <section className="panel record" key={r.hud}>
            <RecordCard data={r} active={section === stations.length + 1 + i} />
          </section>
        ))}

        <section className="panel beat" id="off-clock">
          <div className="card center">
            <div className="card-anatomy">{offClock.label}</div>
            <h2>{offClock.title}</h2>
            <p>{offClock.body}</p>
            <blockquote>{offClock.pull}</blockquote>
            <div className="btn-row">
              <a className="btn primary" href={links.instagram} target="_blank" rel="noopener noreferrer">
                Read on Instagram ↗
              </a>
              <a className="btn" href={links.fiction} target="_blank" rel="noopener noreferrer">
                Read fiction ↗
              </a>
            </div>
          </div>
        </section>

        <section className="panel beat" id="contact">
          <div className="card center">
            <div className="card-anatomy">{contact.label}</div>
            <h2>{contact.title}</h2>
            <p>{contact.body}</p>
            <div className="contact-email">
              <a href={`mailto:${links.email}`}>{links.email}</a>
            </div>
            <div className="contact-phone">{phone}</div>
            <div className="btn-row">
              <a className="btn" href={links.github} target="_blank" rel="noopener noreferrer">GitHub ↗</a>
              <a className="btn" href={links.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>
              <a className="btn primary" href={links.cvFull} target="_blank" rel="noopener noreferrer">Full CV ↓</a>
              <a className="btn" href={links.resume} target="_blank" rel="noopener noreferrer">Resume (concise) ↓</a>
            </div>
            <p className="muted">
              STATUS: <span className="ok">{contact.status}</span>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
