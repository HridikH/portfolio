// The site: fixed WebGL stage + native scroll column driving the camera rig.
// Sections: hero, highlights, project gallery, experience, off the clock, contact.
import { Component, ReactNode, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import RobotModel from './three/RobotModel';
import CircularCarousel from './components/CircularCarousel';
import Stage from './three/Stage';
import Effects from './three/Effects';
import CameraRig from './three/CameraRig';
import { detectTier, prefersReducedMotion } from './three/quality';
import { stations, links, offClock, contact, k1Highlights, cardSide, Station, Region } from './data/stations';
import { recordSections, phone, RecordSectionData } from './data/resume';

const SHOWCASE_SECTIONS = 3;
const SECTIONS = SHOWCASE_SECTIONS + recordSections.length + 2;
const projectItems = stations.map((project) => ({
  id: project.id,
  title: project.title,
  subtitle: project.hud,
  image: project.media?.type === 'image' ? project.media.src : project.media?.poster ?? project.gallery?.[project.gallery.length - 1]?.poster,
}));
const [simulation, robotTests, training] = k1Highlights;

// Catches any failure inside the WebGL stage (GLB decode error, lost context,
// Three.js init failure) so the whole page never blanks out. On error we fall
// back to the static robot poster while the carousels remain usable.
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

function StationCard({ s, active }: { s: Station; active: boolean }) {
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
      <h2>{s.title}</h2>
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
      {s.gallery && (
        <div className="card-gallery">
          {s.gallery.map((g) => (
            <figure key={g.src}>
              <video src={g.src} poster={g.poster} muted loop playsInline controls preload="none" aria-label={g.caption} />
              <figcaption>{g.caption}</figcaption>
            </figure>
          ))}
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
  const [projectIndex, setProjectIndex] = useState(0);
  const [robotPaused, setRobotPaused] = useState(false);
  const project = stations[projectIndex];
  const { progress, section } = useScrollProgress(reduced);
  const dancing = !reduced && !robotPaused;
  const mouse = useRef({ x: 0, y: 0 });
  const focus = useRef(new THREE.Vector3(0, 0.8, 0));
  const [dofClose, setDofClose] = useState(false);

  const activeStation = section === 2 ? project : null;
  const activeRegion: Region | null = activeStation?.region ?? null;

  useEffect(() => {
    const showLinkedProject = () => {
      const index = stations.findIndex(({ id }) => window.location.hash === `#${id}`);
      if (index < 0) return;
      setProjectIndex(index);
      document.getElementById('projects')?.scrollIntoView();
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
    <div className={`site ${staticView ? 'static' : ''}`} data-mode="dark">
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
            <Stage mode="dark" tier={tier} />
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

      {/* HUD: name + status left/center, persistent actions right */}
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
          <a href="/k1.html">K1 case study</a>
          <a href="/projects.html">Notes</a>
          <a href={links.resume} target="_blank" rel="noopener noreferrer">Resume ↓</a>
          <a href={`mailto:${links.email}`}>Contact</a>
        </nav>
      </header>

      {/* scroll column */}
      <main className="scroll-col">
        <section className="panel hero">
          <div className="hero-copy">
            <p className="hero-kicker">Computer Engineering at UIUC · Embedded Systems · Robotics</p>
            <h1>Hridik Hingorani</h1>
            <p className="hero-role">
              I bring up embedded hardware, write the software that connects it, and test it on real robots and vehicles.
              Computer Engineering at UIUC, Mathematics minor, May 2027.
            </p>
            <div className="hero-feature">
              <div className="hero-lead">
                <a href="/projects.html#glasses-demo" aria-label="Watch the smart glasses demo">
                  <img src="/media/smart-glasses-poster.jpg" width="1200" height="675" alt="Assembled smart glasses prototype with its OV5640 camera" />
                </a>
                <div>
                  <a className="hero-feature-title" href="/projects.html#glasses">{stations[0].title}</a>
                  <p>Camera bring-up, custom PCB firmware, and live component recognition.</p>
                  <a className="feature-action" href="/projects.html#glasses-demo">Watch Demo</a>
                </div>
              </div>
              <div className="hero-links">
                <a href="#highlights">Highlights</a>
                <a href="#projects">Project gallery</a>
                <a href="/k1.html#hardware">Hardware video</a>
                <a href="https://github.com/HridikH/k1-push-recovery" target="_blank" rel="noopener noreferrer">Code ↗</a>
                <a href="/projects.html">Engineering notes</a>
                <a href="/projects.html#skills">Skills</a>
                <a href={links.resume} target="_blank" rel="noopener noreferrer">Resume ↓</a>
                <a href={`mailto:${links.email}`}>Contact</a>
              </div>
            </div>
            <p className="hero-sub">
              Browse the highlights and projects below.
            </p>
            <p className="hero-note">
              {staticView
                ? 'Static robot preview.'
                : 'The render is a Unitree G1 model, used here for visualization.'}
            </p>
          </div>
        </section>

        <section className="panel featured-panel" id="highlights" aria-labelledby="featured-title">
          <div className="featured-work">
            <h2 id="featured-title">Highlights</h2>
            <div className="featured-grid">
              <article className="featured-card">
                <a className="featured-media" href="/projects.html#glasses-demo" aria-label="Watch the Smart Glasses demo">
                  <img src="/media/smart-glasses-poster.jpg" width="1200" height="675" loading="lazy"
                    alt="Assembled Smart Glasses prototype with its camera and custom PCB" />
                </a>
                <div className="featured-copy">
                  <h3>Embedded AI Smart Glasses</h3>
                  <p>Custom ESP32-S3 hardware, camera bring-up, and live component recognition in a wearable.</p>
                  <div className="featured-links">
                    <a href="/projects.html#glasses-demo">Watch Demo</a>
                    <a href="/projects.html#glasses">Technical writeup</a>
                  </div>
                </div>
              </article>
              <article className="featured-card">
                {robotTests.clip && (
                  <video className="featured-media" src={robotTests.clip.src} poster={robotTests.clip.poster}
                    controls muted playsInline preload="none" aria-label="Booster K1 physical push-recovery test" />
                )}
                <div className="featured-copy">
                  <h3>Booster K1 Push Recovery</h3>
                  <p>{robotTests.caption}</p>
                  <dl className="featured-results">
                    {[robotTests, simulation, training].map((metric) => (
                      <div key={metric.id}>
                        <dt>{metric.label}</dt>
                        <dd><a href={metric.href} title={metric.caption}>{metric.value}</a></dd>
                      </div>
                    ))}
                  </dl>
                  <div className="featured-links"><a href="/k1.html">Read the case study</a></div>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className="panel showcase" id="projects">
          <CircularCarousel id="projects" title="Project gallery" items={projectItems}
            index={projectIndex} onSelect={setProjectIndex}>
            <StationCard key={project.id} s={project} active />
          </CircularCarousel>
        </section>

        {recordSections.map((r, i) => (
          <section className={`panel record ${cardSide(2 + i)}`} key={r.hud}>
            <RecordCard data={r} active={section === SHOWCASE_SECTIONS + i} />
          </section>
        ))}

        <section className={`panel beat ${cardSide(2 + recordSections.length)}`} id="off-clock">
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

        <section className={`panel beat ${cardSide(2 + recordSections.length + 1)}`} id="contact">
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
            <p className="muted">
              STATUS: <span className="ok">{contact.status}</span>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
