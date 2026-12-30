// The single source of truth for project content. Copy is Hridik's: dry, deadpan, concise.
// bodyY: 0 = top of head, 1 = soles of feet. Drives camera traverse + scroll order (top to bottom).
// region: which G1 mesh-group lights up when this station is active.
// featuredRank: strongest-first ordering for any "featured" surface, INDEPENDENT of body location.
//   The robot walk stays head-to-toe (by bodyY); featuredRank lets a featured view lead with the
//   strongest completed work without disturbing the anatomical mapping.
// phase: completed (default) | in-progress | planned. Drives the status badge + amber treatment.
//   Completed work leads the walk; in-progress/planned are clearly marked and never lead.

const BASE = import.meta.env.BASE_URL;

export type Region =
  | 'brain'
  | 'eyes'
  | 'face'
  | 'jaw'
  | 'spine'
  | 'arms'
  | 'core'
  | 'legs';

export type Phase = 'completed' | 'in-progress' | 'planned';

export type Station = {
  id: string;
  no: string; // project id shown in HUD (sequential, top to bottom)
  region: Region;
  hud: string; // short telemetry label
  anatomy: string; // human-readable region
  title: string;
  blurb: string;
  tags: string[];
  link?: string; // outbound repo/report/demo; omitted when no verified URL exists yet
  demo?: string;
  caseStudy?: string; // on-site technical write-up (k1.html, projects.html#...)
  linkNote?: string; // shown in place of a link for completed work with no public repo (e.g. private coursework)
  phase?: Phase; // undefined == completed
  statusLabel?: string; // overrides the default badge text for in-progress/planned work
  featuredRank?: number; // 1 = strongest; used for featured ordering, not body order
  progress?: string; // what is done so far, in place of a quantified result
  metric?: string; // one quantified result, rendered as a stat line
  media?: { type: 'video' | 'image'; src: string; poster?: string; alt?: string };
  bodyY: number;
};

// Scroll order = array order. The four lead projects are ordered for relevance to
// real-time control / robotics roles, so the camera tours the body rather than
// strictly descending it; bodyY still pins each project to its correct body region.
export const cardSide = (index: number) => index % 2 === 0 ? 'right' : 'left';

const projects: Station[] = [
  {
    id: 'glasses',
    no: 'PRJ-01',
    region: 'eyes',
    hud: 'EMBEDDED VISION',
    anatomy: 'Embedded vision',
    title: 'Embedded AI Smart Glasses | Custom Hardware, Firmware & Computer Vision',
    phase: 'completed',
    featuredRank: 1,
    blurb:
      'ECE 445 senior design, team of three. A wearable embedded platform for hands-free component identification and datasheet retrieval. I owned component selection, schematic capture, power distribution, PCB layout, soldering, bring-up, debugging, and firmware. The wearable assembly, vision pipeline, and operator interface were team deliverables.',
    metric: 'Real hardware: 100/100 live captures over UART · about 95% identification across 100 parts',
    progress: 'Emulated camera: 20/20 UART transactions in each of two runs, 1.21 to 3.65 s per transaction.',
    tags: ['Embedded C', 'ESP-IDF', 'KiCad', 'Custom PCB', 'OV5640', 'UART', 'Wi-Fi'],
    caseStudy: '/glasses.html',
    demo: '/glasses.html#demo',
    media: { type: 'image', src: `${BASE}media/smart-glasses-poster.jpg`, alt: 'Assembled orange smart glasses with the OV5640 camera and controller board' },
    bodyY: 0.16,
  },
  {
    id: 'humanoidrl',
    demo: '/k1.html#hardware',
    no: 'PRJ-02',
    region: 'core',
    hud: 'CORE / POLICY',
    anatomy: 'Learned balance',
    title: 'Humanoid Push Recovery, Booster K1',
    // Matched normal-physics comparison at 15–40 N·s (k1.html#dr-results).
    // Hardware: ROS 2 bags deploy3_*; ~18 hand pushes (impulse not measured), 0 falls, peak tilt 32.4°.
    metric: '93% simulated recovery vs. 86% for push-only training at 15–40 N·s',
    phase: 'completed',
    featuredRank: 1,
    blurb:
      'On a team of three, I built the survival-gated push curriculum, domain-randomization task, and fall-rate benchmark for a Booster K1 walking policy. Training used 4,096 parallel mjlab environments on NCSA Delta NVIDIA A100, A40, and GH200 GPUs, reaching about 400,000 environment steps/s on GH200. I traced stronger-push training failures to illegal-contact terminations and rising action noise. The case study separates simulated recovery rates from hand-push tests on the physical K1.',
    tags: ['Python', 'PyTorch', 'PPO', 'mjlab', 'MuJoCo', 'Domain Randomization', 'Slurm', 'Booster K1'],
    linkNote: 'Team repository access by request',
    caseStudy: '/k1.html',
    bodyY: 0.6,
  },
  {
    id: 'crs',
    caseStudy: '/projects.html#crs',
    metric: '1 kHz torque loop · 5 N-m saturation · peak tracking error within 0.05 degrees in linear motion',
    no: 'PRJ-03',
    region: 'arms',
    hud: 'ARMS / HANDS',
    anatomy: 'Manipulators',
    title: 'Real-Time Task-Space Impedance Control, CRS Arm',
    phase: 'completed',
    featuredRank: 1,
    blurb:
      'A 1 kHz task-space impedance controller in C issuing joint torque commands to a 3-joint arm. Task-space PD law mapped through the Jacobian transpose, per-waypoint stiffness modes for selective compliance, Coulomb and viscous friction compensation, and torque saturation at 5 N-m. Joint velocity estimated by finite-differencing encoder angles through a 3-sample moving average. Normal force is open-loop feedforward via estimated contact stiffness, with no force sensor, verified against a physical scale. Debugged actuator saturation, loop-timing violations, and near-singular configurations on an oscilloscope. Peg insertion, zig-zag, and pushing an egg without breaking it.',
    tags: ['C', 'TMS320F28335 DSP', 'Impedance Control', 'Real-Time'],
    // HridikH/ME446_repo now returns 404 (deleted or made private). Unlinked so the
    // lead card cannot 404 in front of an interviewer. Restore the link if republished.
    link: undefined,
    linkNote: 'Code available on request',
    media: { type: 'video', src: `${BASE}media/crs-arm.mp4`, poster: `${BASE}media/crs-arm-poster.jpg` },
    bodyY: 0.52,
  },
  {
    id: 'ur3',
    caseStudy: '/projects.html#ur3',
    metric: '142 strokes, drawn in 7 minutes',
    no: 'PRJ-04',
    region: 'eyes',
    hud: 'OPTIC / VISION',
    anatomy: 'Visual cortex',
    title: 'UR3 Vision-Guided Contour Drawing',
    phase: 'completed',
    featuredRank: 2,
    blurb:
      'Closed-form analytic inverse kinematics derived from scratch for a 6-DOF UR3, alongside product-of-exponentials forward kinematics via matrix exponentials, with joint targets sent over ROS and a 0.0005 rad software threshold for advancing waypoints. The vision front end (Canny edge detection, contour extraction, polygonal simplification) maps an arbitrary image onto a 20 cm workspace square. Executed a 142-stroke test drawing in 7 minutes on physical hardware.',
    tags: ['Python', 'ROS', 'OpenCV'],
    link: 'https://github.com/HridikH/ur3-image-drawing',
    media: { type: 'video', src: `${BASE}media/ur3.mp4`, poster: `${BASE}media/ur3-poster.jpg` },
    bodyY: 0.14,
  },
  {
    id: 'kernel',
    caseStudy: '/projects.html#kernel',
    metric: '≈6,000 lines of C and assembly',
    no: 'PRJ-05',
    region: 'spine',
    hud: 'SPINE / BUS',
    anatomy: 'Nervous system',
    title: 'RISC-V Preemptive Multitasking OS Kernel',
    phase: 'completed',
    featuredRank: 3,
    blurb:
      'A roughly 6,000-line bare-metal kernel built from scratch: preemptive scheduler with deterministic context switching, Sv39 three-level virtual memory, interrupt handling, UART, RTC and VirtIO block drivers, synchronization primitives, a FAT filesystem, fork/exec/exit, pipes, and an interactive shell. Traced a page-table entry truncation bug through GDB and QEMU that silently corrupted physical page numbers on high-address mappings, isolated it to PTE field packing, and validated the fix across the full paging path.',
    tags: ['C', 'RISC-V Assembly', 'Systems'],
    // Private ECE 391 coursework: not published, to respect course academic-integrity policy.
    link: undefined,
    linkNote: 'Code available on request',
    media: { type: 'image', src: `${BASE}media/kernel-terminal.svg`, alt: 'RISC-V kernel terminal illustration showing boot messages and the date command' },
    bodyY: 0.42,
  },
  {
    id: 'autonomy',
    demo: '/projects.html#gem-demo',
    caseStudy: '/projects.html#gem',
    no: 'PRJ-06',
    region: 'brain',
    hud: 'BRAIN / AUTONOMY',
    anatomy: 'Decision and planning',
    title: 'Self-Driving Stack, Polaris GEM',
    phase: 'completed',
    featuredRank: 2,
    blurb:
      'ROS 2 autonomy on a full-scale Polaris GEM. On a four-person team, I owned control and test tooling: Pure Pursuit, a Stanley comparison, speed PID, and limits on commands to the PACMod drive-by-wire system. Recorded ROS bags and RTK routes supported calibration, replay diagnostics, and track simulation.',
    progress:
      'Hardware: camera-based lane keeping on straights and turns. Recorded-lap replay: up to 0.36 m lateral localization error with nominal initialization. Simulation: full modeled laps. Vehicle validation shown here covers lane keeping.',
    tags: ['ROS 2', 'C++', 'Python', 'PACMod', 'Camera perception', 'Gazebo'],
    // Code repo is private to the course org; the public project site has the write-up and videos.
    link: 'https://safeautonomy-illinois-students.github.io/fa26_ece484_final_project_site_team_GEMstones/',
    media: { type: 'video', src: `${BASE}media/gem-ev4.mp4`, poster: `${BASE}media/gem-ev4-poster.jpg` },
    bodyY: 0.06,
  },
  {
    id: 'anyskin',
    no: 'PRJ-14',
    region: 'arms',
    hud: 'HANDS / TOUCH',
    anatomy: 'Tactile grasp',
    title: 'AnySkin–UMI Tactile Gripper',
    phase: 'in-progress',
    statusLabel: 'In development',
    featuredRank: 3,
    blurb:
      'A handheld UMI-style parallel-jaw gripper with replaceable AnySkin magnetic fingertips, built to record synchronized touch and camera data from human grasp demonstrations and later arrest slip autonomously. Planned: dual five-magnetometer PCBs (30 magnetic channels), an ESP32-S3 isolating the identical left and right I2C address sets, 100 Hz target tactile frames and 30 fps video. I lead electronics, firmware and controls; Stuti Bhatia leads mechanical design and fabrication.',
    progress:
      'Project definition, architecture and experiment plan written (Dec 2026). No hardware results yet: every rate and spec above is a target, not a measurement.',
    tags: ['ESP32-S3', 'MLX90393', 'I2C', 'PCB design', 'Tactile sensing', 'Python'],
    caseStudy: '/anyskin.html',
    bodyY: 0.5,
  },
  {
    id: 'flexhand',
    no: 'PRJ-07',
    region: 'arms',
    hud: 'HANDS / TELEOP',
    anatomy: 'Teleoperated grasp',
    title: 'Wireless Teleoperated Hand',
    phase: 'in-progress',
    featuredRank: 4,
    blurb:
      'Leader-follower teleoperation over ESP-NOW: a 5-channel analog flex-sensor PCB designed in KiCad that passes design rule checks, with the ESP32 restricted to ADC1-only pins (GPIO32 to 36) to avoid ADC2 and WiFi contention, 50 kilohm dividers per channel, and a PCA9685 driver on I2C for servo output.',
    progress:
      'Firmware stack written: ADC sampling, the ESP-NOW leader-follower link, and PWM servo mapping. Breadboard-validated the full glove-to-hand signal path, catching hardware bugs before committing the board to fabrication.',
    tags: ['ESP32', 'C++', 'KiCad', 'ESP-NOW', 'PCA9685'],
    caseStudy: '/projects.html#teleop-hand',
    bodyY: 0.56,
  },
  {
    id: 'stm32',
    no: 'PRJ-15',
    region: 'spine',
    hud: 'FIRMWARE / BUS',
    anatomy: 'Embedded firmware',
    title: 'STM32F103 Test Board',
    phase: 'completed',
    blurb:
      'ECE 445 board assignment. Firmware project set up in STM32CubeMX with USB serial (CDC), SPI, I2C and UART peripherals, programmed over SWD and debugged with ST-Link and serial output. Traced a board fault to defective USB-C solder joints and reworked the port.',
    tags: ['C', 'STM32F103', 'USB CDC', 'STM32CubeMX', 'ST-Link'],
    caseStudy: '/projects.html#stm32',
    bodyY: 0.44,
  },
  {
    id: 'fpga',
    no: 'PRJ-08',
    region: 'eyes',
    hud: 'DIGITAL DESIGN',
    anatomy: 'Real-time graphics',
    title: 'FPGA Real-Time Graphics and Aim Trainer',
    blurb: 'A SystemVerilog aim trainer that combines HDMI video generation, pixel-level rendering, USB HID input, and audio. Validation spans RTL simulation, implementation timing reports, and testing on the physical FPGA.',
    tags: ['SystemVerilog', 'HDMI', 'USB HID', 'RTL simulation'],
    caseStudy: '/projects.html#fpga',
    demo: '/projects.html#fpga-demo',
    bodyY: 0.16,
  },
  {
    id: 'jupiter',
    metric: '0.3 to 0.6 s first token, warm',
    no: 'PRJ-09',
    region: 'jaw',
    hud: 'VOCAL / LANG',
    anatomy: 'Language center',
    title: 'Jupiter AI',
    phase: 'completed',
    featuredRank: 8,
    blurb:
      'A fully local voice assistant for Apple Silicon, no cloud and no API keys. Whisper STT, a Qwen3 router and main model on MLX with speculative decoding and a persistent prompt cache, and Kokoro streaming TTS. Continuous VAD gives real barge-in: start speaking and it halts generation mid-sentence.',
    tags: ['Python', 'MLX', 'Qwen3', 'Whisper', 'Kokoro TTS'],
    link: 'https://github.com/HridikH/JupiterAI',
    media: { type: 'video', src: `${BASE}media/jarvis.mp4`, poster: `${BASE}media/jarvis-poster.jpg` },
    bodyY: 0.26,
  },
  {
    id: 'pendulum',
    caseStudy: '/projects.html#balance',
    no: 'PRJ-10',
    region: 'legs',
    hud: 'LEGS / VEST',
    anatomy: 'Vestibular balance',
    title: 'Inverted Pendulum, Pole Placement and Observer',
    phase: 'completed',
    featuredRank: 4,
    blurb:
      'Pole-placement state feedback with a Luenberger observer, built as two decoupled 2-state blocks and gain-scheduled across the upright and hanging linearizations. Friction parameters identified from logged step-response data.',
    tags: ['MATLAB', 'State Estimation', 'System ID', 'Embedded'],
    // TODO(hridik): add the correct public repo URL if one exists.
    link: undefined,
    media: { type: 'video', src: `${BASE}media/pendulum.mp4`, poster: `${BASE}media/pendulum-poster.jpg` },
    bodyY: 0.86,
  },
  {
    id: 'cartpole',
    caseStudy: '/projects.html#balance',
    metric: '1 kHz RK4 · scratch LQR',
    no: 'PRJ-11',
    region: 'legs',
    hud: 'SIM / CTRL',
    anatomy: 'Motor control',
    title: 'Cart-Pole Control Simulator',
    phase: 'completed',
    featuredRank: 5,
    blurb:
      'An LQR solver written from scratch, numerical linearization through discrete Riccati iteration, with no external math libraries. Benchmarked 6 gain presets against tuned PID on settling time and actuator effort, over full nonlinear dynamics integrated at 1 kHz with RK4.',
    tags: ['Rust', 'LQR', 'PID', 'Simulation'],
    link: 'https://github.com/HridikH/cart-pole-control',
    bodyY: 0.9,
  },
  {
    id: 'geoaudit',
    metric: 'Sealed held-out test: precision 0.73 · recall 0.50 · FPR 0.04',
    no: 'PRJ-13',
    region: 'brain',
    hud: 'GEO / INTEGRITY',
    anatomy: 'Spatial reasoning',
    title: 'GeoAudit: Geospatial Integrity & Reverse Geocoding',
    phase: 'completed',
    featuredRank: 7,
    blurb:
      'Independent research, not affiliated with Apple. A black-box investigation of Apple MapKit reverse geocoding across 1,015 points in five metropolitan regions. Distant landmark records (up to 10.5 km away) passed their neighbourhood and city labels to query points, and the defect replicated on a sealed held-out set. Built a Swift reproduction, an OSM-based reference correction (2.9 ms median, cached), regression tests, and a boundary-aware remediation proposal. Submitted to Apple as FB26094371.',
    tags: ['Swift', 'MapKit', 'Python', 'GIS', 'Computational Geometry', 'Evaluation'],
    link: 'https://github.com/HridikH/GeoAudit',
    caseStudy: '/geoaudit.html',
    bodyY: 0.08,
  },
  {
    id: 'motionplanning',
    metric: 'A* 6 to 11% shorter · under 20 ms',
    no: 'PRJ-12',
    region: 'legs',
    hud: 'PLAN / NAV',
    anatomy: 'Path planning',
    title: 'Motion Planning Visualizer: A* vs RRT*',
    phase: 'completed',
    featuredRank: 6,
    blurb:
      'From-scratch implementations of A* and RRT* benchmarked on identical maps, with animated visualizations of the search expansion. A* found 6 to 11% shorter paths in under twenty milliseconds.',
    tags: ['Python', 'A*', 'RRT*', 'Planning'],
    link: 'https://github.com/HridikH/motion-planning-visualizer',
    bodyY: 0.94,
  },
];

// These projects get individual scroll stops. The rest remain available in the archive.
const featuredIds = ['glasses', 'humanoidrl', 'crs', 'ur3', 'kernel', 'stm32', 'autonomy', 'anyskin', 'flexhand'];

export const stations = featuredIds.map((id, index) => ({
  ...projects.find((project) => project.id === id)!,
  side: cardSide(index),
}));
const archiveIds = ['geoaudit', 'fpga', 'pendulum', 'jupiter', 'motionplanning', 'cartpole'];
export const archive = archiveIds.map((id) => ({
  ...projects.find((project) => project.id === id)!,
  side: 'right' as const,
}));

// Homepage research highlights. Each one names its context; simulated numbers are never presented as hardware.
export const k1Highlights = [
  {
    id: 'simulation', label: 'Simulated recovery', value: '93% vs 86%',
    caption: 'Push curriculum plus domain randomization versus push-only stage1 after one 15–40 N·s trunk push on normal simulated physics.',
    href: '/k1.html#dr-results', action: 'See the recovery benchmark',
    comparison: [{ label: 'Push + domain randomization', value: 93 }, { label: 'Push only', value: 86 }],
  },
  {
    id: 'hardware', label: 'Robot tests', value: '0 falls',
    caption: 'About 18 hand pushes on the physical K1, with a peak tilt of 32°. Push force was unmeasured.',
    href: '/k1.html#hardware', action: 'See the hardware test writeup',
    clip: { src: `${BASE}media/k1-hw-dr.mp4`, poster: `${BASE}media/k1-hw-dr-poster.jpg` },
  },
  {
    id: 'training', label: 'Training', value: '~400k steps/s',
    caption: 'Measured on NVIDIA GH200 with 4,096 parallel environments on NCSA Delta.',
    href: '/k1.html#infra', action: 'See the training setup',
  },
];

export const links = {
  github: 'https://github.com/HridikH', // profile, not the portfolio repo
  linkedin: 'https://www.linkedin.com/in/HridikH',
  email: 'hridikh2@illinois.edu',
  resume: `${BASE}media/Hridik_Hingorani_Resume.pdf`, // concise
  cvFull: `${BASE}media/Hridik_Hingorani_CV.pdf`, // full, built from resume/cv.tex
  instagram: 'https://instagram.com/dilkikhaamoshiyan',
  fiction: 'https://instagram.com/hridik775',
};

// "Off the clock" + contact copy, carried over from the previous site verbatim.
export const offClock = {
  label: 'Off the clock',
  title: 'The other half compiles too.',
  body:
    'Alongside the engineering, Hridik writes poetry and literary fiction. The poems lean on Mumbai-specific references, Hinglish code-switching, and language he tries to keep precise. Posted, fairly regularly, on Instagram.',
  pull: 'Engineering and writing are both just ways of making something out of nothing.',
};

export const contact = {
  label: 'Contact',
  title: 'Get in touch',
  body: 'Open to full-time roles in embedded systems, hardware, robotics, reinforcement learning and controls starting summer 2027. Champaign, IL.',
  status: 'open to full-time roles from summer 2027 (embedded systems, hardware, robotics & controls)',
};
