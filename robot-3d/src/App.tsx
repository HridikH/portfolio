// The site: fixed WebGL stage + native scroll column driving the camera rig.
// Sections: hero, selected projects, archive, experience, off the clock, contact.
import { Component, ReactNode, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import RobotModel from './three/RobotModel';
import Stage from './three/Stage';
import Effects from './three/Effects';
import CameraRig from './three/CameraRig';
import { detectTier, prefersReducedMotion } from './three/quality';
import { stations, links, offClock, contact, k1Highlights, cardSide, selectedProjects, Station, Region } from './data/stations';
import { recordSections, phone, RecordSectionData } from './data/resume';

const FIRST_RECORD = 1 + selectedProjects.length;
const SECTIONS = FIRST_RECORD + recordSections.length + 2;
const archivedProjects = stations.filter((project) => !selectedProjects.includes(project));
const [simulation, robotTests, training] = k1Highlights;

// Catches any failure inside the WebGL stage (GLB decode error, lost context,
// Three.js init failure) so the whole page never blanks out. On error we fall
// back to the static robot poster while the project cards remain usable.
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

// Interpolate between panel centers, including panels taller than the viewport.
function useScrollProgress(reduced: boolean) {
  const progress = useRef(0);
  const [section, setSection] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const panels = Array.from(document.querySelectorAll<HTMLElement>('.scroll-col > .panel'));
    if (panels.length < 2) return;
    let anchors: number[] = [];
    const onScroll = () => {
      const y = window.scrollY;
      const next = anchors.findIndex((anchor) => anchor > y);
      const i = next === -1 ? anchors.length - 2 : Math.max(0, next - 1);
      const fraction = THREE.MathUtils.clamp((y - anchors[i]) / Math.max(1, anchors[i + 1] - anchors[i]), 0, 1);
      const position = i + fraction;
      progress.current = position / (anchors.length - 1);
      setSection(Math.round(position));
    };
    const measure = () => {
      anchors = panels.map((panel) =>
        panel.getBoundingClientRect().top + window.scrollY + (panel.offsetHeight - window.innerHeight) / 2,
      );
      anchors[0] = 0;
      anchors[anchors.length - 1] = document.documentElement.scrollHeight - window.innerHeight;
      onScroll();
    };
    const observer = new ResizeObserver(measure);
    panels.forEach((panel) => observer.observe(panel));
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measure);
    };
  }, [reduced]);
  return { progress, section };
}

function RecordCard({ data, active }: { data: RecordSectionData; active: boolean }) {
  return (
    <div className={`card wide ${active ? 'active' : ''}`}>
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

function StationCard({ s, active, showTitle = true }: { s: Station; active: boolean; showTitle?: boolean }) {
  const pending = s.phase === 'in-progress' || s.phase === 'planned';
  const badge = s.phase === 'in-progress' ? 'In progress' : s.phase === 'planned' ? 'Planned' : null;
  return (
    <div className={`card ${pending ? 'planned' : ''} ${active ? 'active' : ''}`}>
      <div className="card-hud">
        <span className="card-region">{s.hud}</span>
        {badge && (
          <span className="card-status" role="status">
            {badge}
          </span>
        )}
      </div>
      {showTitle && <h2>{s.title}</h2>}
      <div className="card-anatomy">{s.anatomy}</div>
      <div className="card-actions">
        {s.demo && <a className="card-link case" href={s.demo}>Watch Demo</a>}
        {s.caseStudy && (
          <a className="card-link case" href={s.caseStudy}>
            {s.id === 'humanoidrl' ? 'Read the case study' : 'Technical notes'}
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
      {s.media?.type === 'image' && (
        <img src={s.media.src} alt={s.media.alt ?? `${s.title} preview`} loading="lazy" />
      )}
      <div className="card-tags">
        {s.tags.map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>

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
  const [robotPaused, setRobotPaused] = useState(false);
  const { progress, section } = useScrollProgress(reduced);
  const dancing = !reduced && !robotPaused;
  const mouse = useRef({ x: 0, y: 0 });
  const focus = useRef(new THREE.Vector3(0, 0.8, 0));
  const [dofClose, setDofClose] = useState(false);

  const activeStation = selectedProjects[section - 1];
  const activeRegion: Region | null = activeStation?.region ?? null;

  useEffect(() => {
    const showLinkedProject = () => {
      const id = window.location.hash.slice(1);
      if (!['highlights', 'projects', 'archive'].includes(id) && !stations.some((project) => project.id === id)) return;
      const target = document.getElementById(id);
      if (target instanceof HTMLDetailsElement) target.open = true;
      target?.scrollIntoView();
    };
    showLinkedProject();
    window.addEventListener('hashchange', showLinkedProject);
    return () => window.removeEventListener('hashchange', showLinkedProject);
  }, []);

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
    <div className={`site ${staticView ? 'static' : ''}`}>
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
            alpha: true,
            antialias: tier === 'low',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.0,
            powerPreference: 'high-performance',
          }}
          frameloop={reduced ? 'demand' : 'always'}
        >
          <Suspense fallback={null}>
            <Stage mode="light" tier={tier} transparent />
            <RobotModel
              activeRegion={activeRegion === 'core' ? 'spine' : activeRegion}
              idle={dancing}
              dance={dancing}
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

      <a className="skip-link" href="#main">Skip to content</a>
      <header className="hud">
        <div className="hud-name">HRIDIK HINGORANI</div>
        <div className="hud-status">
          {activeStation ? activeStation.hud : 'PORTFOLIO'}
        </div>
        <nav className="hud-actions" aria-label="Site">
          {!staticView && !reduced && <button type="button" className="robot-toggle"
            onClick={() => setRobotPaused((paused) => !paused)}>
            {robotPaused ? 'Resume robot' : 'Pause robot'}
          </button>}
          <a href={links.resume}>Resume</a>
          <a href={links.github}>GitHub</a>
          <a href={links.linkedin}>LinkedIn</a>
          <a href={`mailto:${links.email}`}>Contact</a>
        </nav>
      </header>

      {/* scroll column */}
      <main className="scroll-col" id="main" tabIndex={-1}>
        <section className="panel hero">
          <div className="hero-copy">
            <p className="hero-kicker">Computer Engineering · University of Illinois Urbana-Champaign</p>
            <h1>Hridik <span>Hingorani</span></h1>
            <p className="hero-role">
              I write firmware, bring up boards, and test control software on robots and vehicles.
            </p>
            <p className="hero-sub">Computer Engineering B.S. · Mathematics minor · May 2027</p>
            <nav className="hero-links" aria-label="Portfolio sections">
              <a className="action-primary" href="#highlights">Selected work</a>
              <a href="#archive">Archive</a>
              <a href="/projects.html">Engineering notes</a>
              <a href="/projects.html#skills">Skills</a>
            </nav>
          </div>
        </section>

        <section className="panel project-panel right" id="highlights" aria-labelledby="featured-title">
          <article className="featured-card" id="glasses">
            <span id="projects" aria-hidden="true" />
            <header className="featured-heading">
              <p className="work-context">ECE 445 senior design · Embedded vision</p>
              <h2 id="featured-title"><a href="/glasses.html">Smart Glasses</a></h2>
            </header>
            <video className="featured-media" controls playsInline preload="none" poster="/media/smart-glasses-poster.jpg"
              aria-label="Narrated Smart Glasses demonstration">
              <source src="/media/smart-glasses-demo.mp4" type="video/mp4" />
              <track kind="captions" src="/media/smart-glasses-en.vtt" srcLang="en" label="English" />
            </video>
            <div className="featured-copy">
              <p>A wearable that identifies electronic components and retrieves datasheets. I brought up the ESP32-S3 camera path and worked on the UART JPEG transport and diagnostics.</p>
              <p className="work-caption"><a href="/glasses.html#validation">20/20 UART stress-test captures passed</a> with an emulated camera.</p>
              <div className="featured-links">
                <a href="/glasses.html">Read the case study</a>
                <a href="/glasses.html#demo">Watch the demo</a>
              </div>
            </div>
          </article>
        </section>

        <section className="panel project-panel left" id="humanoidrl" aria-label="Booster K1 Push Recovery">
          <article className="featured-card">
            <header className="featured-heading">
              <p className="work-context">Humanoid locomotion · Sim-to-real</p>
              <h2><a href="/k1.html">Booster K1 Push Recovery</a></h2>
            </header>
            <div className="featured-evidence">
              {robotTests.clip && (
                <video className="featured-media" src={robotTests.clip.src} poster={robotTests.clip.poster}
                  controls muted playsInline preload="none" aria-label="Physical Booster K1 hand-push test on a safety gantry" />
              )}
              <figure>
                <a href="/k1.html#hardware">
                  <img src="/figures/k1-hw-tilt.svg" width="720" height="630" loading="lazy"
                    alt="Trunk tilt traces for four physical K1 runs, including a 32 degree peak for the push plus domain randomization policy" />
                </a>
                <figcaption>Trunk tilt from the hardware runs.</figcaption>
              </figure>
            </div>
            <div className="featured-copy">
              <p>I built the push curriculum and fall-rate benchmark for a walking policy, then tested the policy on the physical K1 with the team.</p>
              <dl className="featured-results">
                {[simulation, robotTests, training].map((metric) => (
                  <div key={metric.id}>
                    <dt>{metric.label}</dt>
                    <dd><a href={metric.href} title={metric.caption}>{metric.value}</a></dd>
                  </div>
                ))}
              </dl>
              <p className="work-caption">93% with domain randomization and the adaptive curriculum versus 86% with push-only training, after one 15–40 N·s push in the same normal-physics simulation.</p>
              <p className="work-caption">Hardware result covers about 18 hand pushes on a safety gantry. Push force was unmeasured.</p>
              <div className="featured-links"><a href="/k1.html">Read the case study</a><a href="/k1.html#hardware">Hardware results</a></div>
            </div>
          </article>
        </section>

        {selectedProjects.slice(2).map((project, i) => (
          <section className={`panel project-panel ${cardSide(i + 2)}`} id={project.id} key={project.id}
            aria-label={project.title}>
            <StationCard s={project} active={section === i + 3} />
          </section>
        ))}

        <section className="work-archive" id="archive" aria-labelledby="archive-title">
          <h2 id="archive-title">Project archive</h2>
          <ul>
            {archivedProjects.map((item) => (
              <li key={item.id}>
                <details id={item.id}>
                  <summary>{item.title}</summary>
                  <StationCard s={item} active={false} showTitle={false} />
                </details>
              </li>
            ))}
          </ul>
        </section>

        {recordSections.map((r, i) => (
          <section className={`panel record ${cardSide(FIRST_RECORD - 1 + i)}`} key={r.hud}>
            <RecordCard data={r} active={section === FIRST_RECORD + i} />
          </section>
        ))}

        <section className={`panel beat ${cardSide(FIRST_RECORD - 1 + recordSections.length)}`} id="off-clock">
          <div className={`card closing ${section === SECTIONS - 2 ? "active" : ""}`}>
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

        <section className={`panel beat ${cardSide(FIRST_RECORD - 1 + recordSections.length + 1)}`} id="contact">
          <div className={`card closing ${section === SECTIONS - 1 ? "active" : ""}`}>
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
          </div>
        </section>
      </main>
    </div>
  );
}
