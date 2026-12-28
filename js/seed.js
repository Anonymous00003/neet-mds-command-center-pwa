/* ==========================================================================
   NEET MDS 2027 Revision PWA (v8) — Lean Preview Seed Data
   Mirrors NOTE_COVERAGE, 18 Skeleton subject tabs, END_SUMMARY, REVISIONS,
   and PYQ_SUMMARY. Replaced automatically when user taps "Pull Live".
   ========================================================================== */

export const INITIAL_SEED_DATA = {
  isPreviewData: true,
  lastPulledAt: null,

  // Minimal REVISIONS snapshot (used to match topic next due dates)
  tracker: {
    asOfDate: '2026-12-28',
    revisions: [
      { id: 'REV_ORTHO_1', subject: 'ORTHO', topic: 'Growth_and_Development', stage: 'R2', ladder: 'Standard', dueDate: '2026-12-25', sessionDate: '2026-12-18', status: 'pending' },
      { id: 'REV_OP_1', subject: 'OP', topic: 'Odontogenic_Tumors', stage: 'R1', ladder: 'Standard', dueDate: '2026-12-28', sessionDate: '2026-12-25', status: 'pending' },
      { id: 'REV_ORTHO_2', subject: 'ORTHO', topic: 'Cephalometrics', stage: 'R1', ladder: 'Standard', dueDate: '2026-12-30', sessionDate: '2026-12-27', status: 'pending' },
      { id: 'REV_CONS_1', subject: 'CONS', topic: 'Endodontic_Diagnosis', stage: 'R2', ladder: 'Standard', dueDate: '2026-12-27', sessionDate: '2026-12-20', status: 'pending' }
    ],
    subjectStats: {
      'ORTHO': { subject: 'ORTHO', lectureHrs: 28, watchedHrs: 10.5, leftHrs: 17.5, donePct: '38%' },
      'CONS': { subject: 'CONS', lectureHrs: 32, watchedHrs: 8, leftHrs: 24, donePct: '25%' },
      'OP': { subject: 'OP', lectureHrs: 30, watchedHrs: 5, leftHrs: 25, donePct: '17%' },
      'GEN SX': { subject: 'GEN SX', lectureHrs: 22, watchedHrs: 3, leftHrs: 19, donePct: '14%' },
      'PROSTHO': { subject: 'PROSTHO', lectureHrs: 34, watchedHrs: 0, leftHrs: 34, donePct: '0%' },
      'DM': { subject: 'DM', lectureHrs: 18, watchedHrs: 0, leftHrs: 18, donePct: '0%' }
    }
  },

  noteCoverage: [
    {
      subject: 'ORTHO',
      topic: 'Growth_and_Development',
      notesPages: 'P1-P5',
      dateAdded: '2026-12-18',
      pyqIndexedThrough: '2026',
      totalQs: 12,
      pyqHitsCount: 5,
      deltaScanStatus: 'UP_TO_DATE',
      lastDeltaScan: '2026-12-24',
      recent2017Pct: 36,
      nextRevisionDate: '2026-12-25',
      revisionStage: 'R2',
      syncStatus: 'Preview'
    },
    {
      subject: 'CONS',
      topic: 'Endodontic_Diagnosis',
      notesPages: 'P1-P5',
      dateAdded: '2026-12-20',
      pyqIndexedThrough: '2025',
      totalQs: 5,
      pyqHitsCount: 3,
      deltaScanStatus: 'UP_TO_DATE',
      lastDeltaScan: '2026-12-22',
      recent2017Pct: 40,
      nextRevisionDate: '2026-12-27',
      revisionStage: 'R2',
      syncStatus: 'Preview'
    },
    {
      subject: 'OP',
      topic: 'Odontogenic_Tumors',
      notesPages: 'P1-P6',
      dateAdded: '2026-12-25',
      pyqIndexedThrough: '2026',
      totalQs: 5,
      pyqHitsCount: 4,
      deltaScanStatus: 'UP_TO_DATE',
      lastDeltaScan: '2026-12-26',
      recent2017Pct: 50,
      nextRevisionDate: '2026-12-28',
      revisionStage: 'R1',
      syncStatus: 'Preview'
    },
    {
      subject: 'ORTHO',
      topic: 'Cephalometrics',
      notesPages: 'P6-P11',
      dateAdded: '2026-12-27',
      pyqIndexedThrough: '2026',
      totalQs: 6,
      pyqHitsCount: 3,
      deltaScanStatus: 'UP_TO_DATE',
      lastDeltaScan: '2026-12-27',
      recent2017Pct: 42,
      nextRevisionDate: '2026-12-30',
      revisionStage: 'R1',
      syncStatus: 'Preview'
    }
  ],

  skeletonRows: [
    // ORTHO — Growth_and_Development (12 items: 2 Mastered, 2 Yellow, 1 Red, 7 Unseen)
    {
      subject: 'ORTHO', topic: 'Growth_and_Development', page: 'P1', qNo: '1.1',
      badges: '🔥📌[2024, 2021, 2018]',
      question: 'According to **Scammon’s growth curves**, which tissue reaches **~200%** of adult size around age 10–12 before regressing?',
      answer: '**Lymphoid tissue** (peaks near age 10–12, then involutes to 100% by adulthood).',
      pyqTwist: '📌 PYQ Breakdown (2024):\n- A) Neural — 90% by age 6–7\n- B) **Lymphoid** — peaks at 200%\n- C) General — S-shaped\n- D) Genital — rapid rise at puberty',
      pyqYears: '2024, 2021, 2018',
      revisionStatus: 'Mastered', reserveTag: '', isMastered: true, isVolatile: false, isMB: false
    },
    {
      subject: 'ORTHO', topic: 'Growth_and_Development', page: 'P1', qNo: '1.2',
      badges: '🔥🔢',
      question: '**Cephalocaudal gradient of growth**: at birth, the **head** represents ____% of total body height, reducing to ____% in adults.',
      answer: '**30%** at birth → **12%** in adults.',
      pyqTwist: 'Mandible grows **more and longer** than maxilla due to cephalocaudal gradient.',
      pyqYears: '2022',
      revisionStatus: '🟡 Forgot once', reserveTag: 'yellow', isMastered: false, isVolatile: true, isMB: false
    },
    {
      subject: 'ORTHO', topic: 'Growth_and_Development', page: 'P2', qNo: '2.1a',
      badges: '⚠️🧠',
      question: 'Name the **three primary mechanisms** of bone growth according to **Enlow**.',
      answer: '**Remodeling** (cortical drift), **Displacement** (primary vs secondary), and **Apposition/Resorption**.',
      pyqTwist: 'Mnemonic 🧠: **R-D** — Drift changes shape/location; Displacement moves the entire bone.',
      pyqYears: '',
      revisionStatus: 'Not Started', reserveTag: '', isMastered: false, isVolatile: false, isMB: false
    },
    {
      subject: 'ORTHO', topic: 'Growth_and_Development', page: 'P2', qNo: '2.1b',
      badges: '🔥⚠️📌[2023, 2019]',
      question: 'In **Enlow’s V-principle**, bone deposition occurs on the ____ surface and resorption on the ____ surface.',
      answer: 'Deposition on the **inner (concave)** surface; resorption on the **outer (convex)** surface.',
      pyqTwist: 'Flip-word: **Palate** moves downward via **oral deposition + nasal resorption**.',
      pyqYears: '2023, 2019',
      revisionStatus: '🔴 Forgot again', reserveTag: 'red', isMastered: false, isVolatile: false, isMB: false
    },
    {
      subject: 'ORTHO', topic: 'Growth_and_Development', page: 'P3', qNo: '3.1',
      badges: '🔥📌[2025, 2020]',
      question: 'Which **functional matrix theory** component drives **secondary displacement** of the maxilla?',
      answer: '**Capsular matrix** (functional spaces: oronasopharyngeal cavity + brain).',
      pyqTwist: 'Periosteal = **transformation (shape/size)**; Capsular = **translation (position)**.',
      pyqYears: '2025, 2020',
      revisionStatus: 'Not Started', reserveTag: '', isMastered: false, isVolatile: false, isMB: false
    },
    {
      subject: 'ORTHO', topic: 'Growth_and_Development', page: 'P3', qNo: '3.2',
      badges: '🔢⚠️',
      question: '**Spheno-occipital synchondrosis** closes around age ____ in females and ____ in males.',
      answer: '**13–15 yrs** in females; **16–18 yrs** in males (last synchondrosis to fuse).',
      pyqTwist: 'TRAP: **Spheno-ethmoidal** closes at 6–7 yrs; **Intersphenoid** closes at birth.',
      pyqYears: '2021',
      revisionStatus: '🟡 Forgot once', reserveTag: 'yellow', isMastered: false, isVolatile: true, isMB: false
    },
    {
      subject: 'ORTHO', topic: 'Growth_and_Development', page: 'P4', qNo: '4.1',
      badges: '🔥💡',
      question: 'What is the **last dimension** of the dental arch/face to complete growth (**3-plane sequence**)?',
      answer: '**Vertical (Height)** — sequence: **Width → Length (AP) → Height (Vertical)**.',
      pyqTwist: '💡 HELP hook: **W-L-H** — widen door, lengthen hallway, raise ceiling.',
      pyqYears: '2022, 2017',
      revisionStatus: 'Mastered', reserveTag: '', isMastered: true, isVolatile: false, isMB: false
    },
    {
      subject: 'ORTHO', topic: 'Growth_and_Development', page: 'P4', qNo: '4.2',
      badges: '📌[2020]',
      question: '**Björk’s implant studies** proved which mandibular structure is **NOT** stable for superimposition?',
      answer: '**Lower border of mandible / gonion / coronoid process**.',
      pyqTwist: 'Stable: anterior chin contour, inner cortical plate of symphysis, mandibular canal, 3rd molar crypt.',
      pyqYears: '2020',
      revisionStatus: 'Not Started', reserveTag: '', isMastered: false, isVolatile: false, isMB: false
    },
    {
      subject: 'ORTHO', topic: 'Growth_and_Development', page: 'P5', qNo: '5.1',
      badges: '🔥',
      question: '**Sicher’s Sutural Theory** claims ____ are the primary **independent centers** of growth.',
      answer: '**Sutures** (later disproved by transplantation studies).',
      pyqTwist: 'Compare: **Scott** = nasal septum; **Moss** = functional matrix; **Van Limborgh** = multifactorial.',
      pyqYears: '',
      revisionStatus: 'Not Started', reserveTag: '', isMastered: false, isVolatile: false, isMB: false
    },
    {
      subject: 'ORTHO', topic: 'Growth_and_Development', page: 'P5', qNo: '5.3',
      badges: '🔥🔢📌[2024]',
      question: '**Forward (anterior) mandibular rotation** increases risk of ____ bite and decreases ____ facial height.',
      answer: '**Deep bite**; decreases **lower anterior facial height**.',
      pyqTwist: 'Counterclockwise rotator = deep bite + thick symphysis + curved mandibular canal.',
      pyqYears: '2024',
      revisionStatus: 'Not Started', reserveTag: '', isMastered: false, isVolatile: true, isMB: false
    },
    {
      subject: 'ORTHO', topic: 'Growth_and_Development', page: 'P5', qNo: 'MB(1.18) 1',
      badges: '🔥📌[MB1.18, 2023]',
      question: '**Servosystem theory** of facial growth was proposed by ____ and emphasizes ____ feedback.',
      answer: '**Petrovic (1970)**; **cybernetic / hormonal + occlusal feedback** controlling LPM & condylar growth.',
      pyqTwist: 'A) Moss — functional matrix | B) Scott — cartilage | C) **Petrovic** — servosystem | D) Enlow — counterpart.',
      pyqYears: 'MB1.18, 2023',
      revisionStatus: 'Not Started', reserveTag: '', isMastered: false, isVolatile: false, isMB: true
    },
    {
      subject: 'ORTHO', topic: 'Growth_and_Development', page: 'P5', qNo: 'MB(1.18) 2',
      badges: '⚠️📌[MB1.18]',
      question: 'In **Van Limborgh’s theory**, **local epigenetic factors** include ____.',
      answer: '**Adjacent structures (tongue, muscles, brain, eyeball)**.',
      pyqTwist: 'General epigenetic = **hormones**; Local environmental = **occlusal forces / habits**.',
      pyqYears: 'MB1.18',
      revisionStatus: 'Not Started', reserveTag: '', isMastered: false, isVolatile: false, isMB: true
    },

    // ORTHO — Cephalometrics
    {
      subject: 'ORTHO', topic: 'Cephalometrics', page: 'P6', qNo: '6.1',
      badges: '🔥🔢📌[2025, 2021]',
      question: 'Normal **ANB angle** in **Steiner’s analysis** is ____°; **>4°** indicates skeletal ____.',
      answer: '**2°** (range 0–4°); **>4°** indicates **Skeletal Class II**.',
      pyqTwist: 'Cross-check with **Wits appraisal** when SN plane is tilted.',
      pyqYears: '2025, 2021',
      revisionStatus: 'Not Started', reserveTag: '', isMastered: false, isVolatile: true, isMB: false
    },
    {
      subject: 'ORTHO', topic: 'Cephalometrics', page: 'P6', qNo: '6.2',
      badges: '⚠️',
      question: 'In **Downs analysis**, the **Frankfort Horizontal (FH)** plane connects ____ to ____.',
      answer: '**Porion** to **Orbitale**.',
      pyqTwist: 'Do NOT confuse with **S–N** (anterior cranial base).',
      pyqYears: '2022',
      revisionStatus: 'Mastered', reserveTag: '', isMastered: true, isVolatile: false, isMB: false
    },
    {
      subject: 'ORTHO', topic: 'Cephalometrics', page: 'P7', qNo: '7.1',
      badges: '🔥🔢',
      question: 'Normal **IMPA** in **Tweed’s triangle** is ____° (**FMA** = ____°, **FMIA** = ____°).',
      answer: '**IMPA 90°** (range 87–92°), **FMA 25°**, **FMIA 65°** — sum = **180°**.',
      pyqTwist: 'Mnemonic check: 25 + 90 + 65 = 180°.',
      pyqYears: '2023, 2019',
      revisionStatus: '🟡 Forgot once', reserveTag: 'yellow', isMastered: false, isVolatile: true, isMB: false
    },
    {
      subject: 'ORTHO', topic: 'Cephalometrics', page: 'P7', qNo: '7.2',
      badges: '⚠️🔢📌[2020]',
      question: '**Wits appraisal** drops perpendiculars from **A & B** onto the ____ plane (Females = ____ mm, Males = ____ mm).',
      answer: '**Functional occlusal plane** — Females **0 mm**, Males **−1 mm**.',
      pyqTwist: 'BO slightly ahead of AO in males.',
      pyqYears: '2020',
      revisionStatus: 'Not Started', reserveTag: '', isMastered: false, isVolatile: true, isMB: false
    },
    {
      subject: 'ORTHO', topic: 'Cephalometrics', page: 'P8', qNo: '8.1',
      badges: '🔢',
      question: 'Standard **source-to-mid-sagittal** distance in lateral cephalometry is ____ ft (____ cm).',
      answer: '**5 feet (152.4 cm)**; film-to-object ~15 cm.',
      pyqTwist: 'Magnification factor ≈ **8–10%**.',
      pyqYears: '2018',
      revisionStatus: 'Not Started', reserveTag: '', isMastered: false, isVolatile: true, isMB: false
    },
    {
      subject: 'ORTHO', topic: 'Cephalometrics', page: 'P9', qNo: '9.1',
      badges: '🔥',
      question: '**Björk’s cranial base** superimposition uses ____ point as registration point.',
      answer: '**Sella (S)** along the **S–N** line.',
      pyqTwist: 'Best anatomic superimposition uses **De Coster’s line**.',
      pyqYears: '',
      revisionStatus: 'Not Started', reserveTag: '', isMastered: false, isVolatile: false, isMB: false
    },

    // CONS — Endodontic_Diagnosis
    {
      subject: 'CONS', topic: 'Endodontic_Diagnosis', page: 'P1', qNo: '1.1',
      badges: '⚠️📌[2025]',
      question: 'In **EPT**, what does a **−ve reading** vs a **+ve reading** mean?',
      answer: '**−ve** = tooth likely **non-vital**; **+ve** = only shows nerve fibers respond (**NOT sure pulp is vital/reversible**).',
      pyqTwist: 'Traumatized/immature open-apex teeth may give **false −ve** EPT.',
      pyqYears: '2025',
      revisionStatus: 'Not Started', reserveTag: '', isMastered: false, isVolatile: false, isMB: false
    },
    {
      subject: 'CONS', topic: 'Endodontic_Diagnosis', page: 'P2', qNo: '2.1',
      badges: '🔢🔥',
      question: 'Ideal **cold test** temperature with **Endo-Ice (1,1,1,2-tetrafluoroethane)** is ____°C.',
      answer: '**−26.2°C** (CO₂ snow is **−78°C**).',
      pyqTwist: 'Endo-Ice is safer for enamel than CO₂ snow / ethyl chloride (−4°C).',
      pyqYears: '2023',
      revisionStatus: '🟡 Forgot once', reserveTag: 'yellow', isMastered: false, isVolatile: true, isMB: false
    },
    {
      subject: 'CONS', topic: 'Endodontic_Diagnosis', page: 'P3', qNo: '3.1',
      badges: '🔥',
      question: 'Which **pulp test** measures **actual blood flow** (most reliable in traumatized teeth)?',
      answer: '**Laser Doppler Flowmetry (LDF)** / **Pulse Oximetry**.',
      pyqTwist: 'EPT & thermal tests only assess **neural response**, NOT vascularity.',
      pyqYears: '2024',
      revisionStatus: 'Mastered', reserveTag: '', isMastered: true, isVolatile: false, isMB: false
    },
    {
      subject: 'CONS', topic: 'Endodontic_Diagnosis', page: 'P4', qNo: '4.1',
      badges: '⚠️',
      question: '**Lingering pain > ____ sec** after cold removal indicates **symptomatic irreversible pulpitis**.',
      answer: '**>30 seconds** (some texts cite >10–15 sec lingering).',
      pyqTwist: 'Quick sharp pain that stops immediately = **reversible pulpitis**.',
      pyqYears: '2022',
      revisionStatus: 'Not Started', reserveTag: '', isMastered: false, isVolatile: true, isMB: false
    },
    {
      subject: 'CONS', topic: 'Endodontic_Diagnosis', page: 'P5', qNo: '5.1',
      badges: '🔥',
      question: 'Best **radiographic** diagnostic sign distinguishing **chronic apical abscess** from **granuloma**?',
      answer: '**Sinus tract traced with gutta-percha cone** (clinical + IOPA).',
      pyqTwist: 'Histology alone differentiates granuloma vs cyst definitively.',
      pyqYears: '2021',
      revisionStatus: 'Not Started', reserveTag: '', isMastered: false, isVolatile: false, isMB: false
    },

    // OP — Odontogenic_Tumors
    {
      subject: 'OP', topic: 'Odontogenic_Tumors', page: 'P1', qNo: '1.1',
      badges: '🔥📌[2025, 2022, 2019]',
      question: '**Vickers-Gorlin criteria** are pathognomonic histologic features of ____.',
      answer: '**Ameloblastoma** (palisading, hyperchromatic nuclei, reverse polarization, subnuclear vacuolization).',
      pyqTwist: 'A) **Ameloblastoma** | B) AOT (rosettes) | C) CEOT (Liesegang) | D) Odontoma.',
      pyqYears: '2025, 2022, 2019',
      revisionStatus: 'Mastered', reserveTag: '', isMastered: true, isVolatile: false, isMB: false
    },
    {
      subject: 'OP', topic: 'Odontogenic_Tumors', page: 'P2', qNo: '2.1',
      badges: '🔥⚠️📌[2024, 2020]',
      question: '**AOT (“Two-Thirds Tumor”)** classically occurs in ____, ____ decade, impacted ____.',
      answer: '**Anterior maxilla**, **2nd decade (teen females)**, impacted **maxillary canine**.',
      pyqTwist: 'Encapsulated → **conservative enucleation**.',
      pyqYears: '2024, 2020',
      revisionStatus: '🔴 Forgot again', reserveTag: 'red', isMastered: false, isVolatile: false, isMB: false
    },
    {
      subject: 'OP', topic: 'Odontogenic_Tumors', page: 'P3', qNo: '3.1',
      badges: '🔥📌[2023]',
      question: '**Liesegang rings** + **Congo red positive amyloid** are diagnostic of ____.',
      answer: '**CEOT (Pindborg tumor)**.',
      pyqTwist: 'Radiograph: **“driven snow”** appearance.',
      pyqYears: '2023',
      revisionStatus: 'Not Started', reserveTag: '', isMastered: false, isVolatile: false, isMB: false
    },
    {
      subject: 'OP', topic: 'Odontogenic_Tumors', page: 'P4', qNo: '4.1',
      badges: '⚠️',
      question: '**Odontogenic Myxoma** shows ____ septa (“tennis racket” / “step-ladder”).',
      answer: '**Fine straight angular septa**.',
      pyqTwist: 'Compare: Ameloblastoma septa are **curved**.',
      pyqYears: '2021',
      revisionStatus: 'Not Started', reserveTag: '', isMastered: false, isVolatile: false, isMB: false
    },
    {
      subject: 'OP', topic: 'Odontogenic_Tumors', page: 'P5', qNo: '5.1',
      badges: '🔥🔢',
      question: 'Recommended **surgical margin** for solid/multicystic mandibular **ameloblastoma** is ____ cm.',
      answer: '**1–1.5 cm** beyond radiographic margin.',
      pyqTwist: 'Unicystic **mural** behaves like solid multicystic.',
      pyqYears: '2019',
      revisionStatus: 'Not Started', reserveTag: '', isMastered: false, isVolatile: true, isMB: false
    }
  ],

  examinerSummaries: {
    'ORTHO::Growth_and_Development': {
      mustLock: [
        'Scammon curves: **Lymphoid = 200%** at age 10–12; **Neural = 90%** by age 6–7.',
        'Enlow V-principle: **deposition inside (concave)**, **resorption outside (convex)**.',
        'Moss Functional Matrix: **Capsular = Translation**; **Periosteal = Transformation**.',
        '3D growth completion order: **Width → Length (AP) → Height (Vertical)**.'
      ],
      traps: [
        'Spheno-occipital closes at **13–15F / 16–18M** vs spheno-ethmoidal **6–7 yrs** vs intersphenoid **at birth**.',
        'Björk implants: **lower mandibular border remodels** — NOT stable!'
      ],
      buzzwords: [
        { buzzword: 'Cybernetic / occlusal feedback loop', pick: 'Petrovic Servosystem', wrongOpt: 'Moss Matrix', flipWord: 'capsular/periosteal matrix' },
        { buzzword: '200% peak at age 10–12', pick: 'Lymphoid curve', wrongOpt: 'Neural curve', flipWord: '90% by age 6' },
        { buzzword: 'Forward mandibular rotation', pick: 'Deep bite + ↓LAFH', wrongOpt: 'Open bite + ↑LAFH', flipWord: 'backward rotation' }
      ],
      recent2017Plus: [
        '2025: Functional matrix capsular vs periosteal distinction.',
        '2024: Scammon curve % values & Björk anterior rotation bite type.',
        '2023: Enlow V-principle palatal remodeling & Petrovic servosystem (MB 1.18).'
      ]
    },
    'ORTHO::Cephalometrics': {
      mustLock: [
        'Tweed Triangle: **FMA 25° + IMPA 90° + FMIA 65° = 180°**.',
        'Steiner ANB normal: **2°** (0–4°); **>4° = Class II**, **<0° = Class III**.',
        'Wits uses **Functional Occlusal Plane** (Females **0 mm**, Males **−1 mm**).'
      ],
      traps: [
        'FH plane = **Porion–Orbitale** (not S–N).',
        'Source-to-mid-sagittal = **5 feet (152.4 cm)**.'
      ],
      buzzwords: [
        { buzzword: 'Perpendicular A & B to occlusal plane', pick: 'Wits appraisal', wrongOpt: 'Steiner ANB', flipWord: 'angle at Nasion' }
      ],
      recent2017Plus: [
        '2025: ANB >4° Class II cutoff.',
        '2023: Tweed triangle calculation.'
      ]
    },
    'OP::Odontogenic_Tumors': {
      mustLock: [
        'Ameloblastoma = **Vickers-Gorlin** + **curved** soap-bubble septa + **1–1.5 cm** margin.',
        'AOT = **Two-thirds tumor** (anterior maxilla, teen female, canine, encapsulated).',
        'CEOT = **Liesegang rings + amyloid + driven snow**.'
      ],
      traps: [
        'Straight/angular tennis-racket septa = **Odontogenic Myxoma** (NOT ameloblastoma).',
        'Unicystic **mural** ameloblastoma requires resection like solid multicystic.'
      ],
      buzzwords: [
        { buzzword: 'Reverse polarization + subnuclear vacuolization', pick: 'Ameloblastoma', wrongOpt: 'AOT', flipWord: 'rosette ducts' },
        { buzzword: 'Driven snow + Congo red amyloid', pick: 'CEOT (Pindborg)', wrongOpt: 'COC', flipWord: 'ghost cells' }
      ],
      recent2017Plus: [
        '2025: Vickers-Gorlin criteria.',
        '2024: AOT conservative enucleation vs ameloblastoma resection.',
        '2023: CEOT Liesegang rings & driven snow.'
      ]
    }
  },

  pyqSummary: {
    'ORTHO': { subject: 'ORTHO', total: 302, covered: 35, notYet: 267, coveragePct: '11.6%', era2017Total: 14, era2017Covered: 5 },
    'CONS': { subject: 'CONS', total: 118, covered: 3, notYet: 115, coveragePct: '2.5%', era2017Total: 8, era2017Covered: 1 },
    'OP': { subject: 'OP', total: 142, covered: 0, notYet: 142, coveragePct: '0.0%', era2017Total: 10, era2017Covered: 0 }
  },

  pyqHits: [
    {
      matchKey: 'NEET_MDS_2024.pdf|14|42',
      compositeKey: 'ORTHO|14|2024|42',
      matchType: 'DIRECT',
      pdfName: 'NEET_MDS_2024.pdf',
      pdfPage: '14',
      qNo: '42',
      year: '2024',
      subject: 'ORTHO',
      topic: 'Growth_and_Development',
      matchedSubject: 'ORTHO',
      matchedTopic: 'Growth_and_Development',
      questionStem: 'Which tissue on Scammon’s growth curve reaches approximately 200% of adult size by age 10–12 years before involuting?',
      optionsABCD: 'A) Neural tissue\nB) Lymphoid tissue\nC) General somatic tissue\nD) Genital tissue',
      correctAnswer: 'B) Lymphoid tissue',
      explanationHook: 'Lymphoid peaks at ~200% around age 10–12; neural hits 90% by age 6–7.',
      attemptStatus: 'Wrong',
      wrongCount: 1,
      guessCount: 0,
      intervalDays: 1,
      lastAttempted: '2026-12-26',
      nextDueDate: '2026-12-27',
      suggestedStatus: 'Attempted-Wrong',
      readyState: 'READY'
    },
    {
      matchKey: 'NEET_MDS_2023.pdf|19|18',
      compositeKey: 'ORTHO|19|2023|18',
      matchType: 'DIRECT',
      pdfName: 'NEET_MDS_2023.pdf',
      pdfPage: '19',
      qNo: '18',
      year: '2023',
      subject: 'ORTHO',
      topic: 'Growth_and_Development',
      matchedSubject: 'ORTHO',
      matchedTopic: 'Growth_and_Development',
      questionStem: 'According to Enlow’s V-principle, the hard palate relocates downward during growth by:',
      optionsABCD: 'A) Resorption on oral surface, deposition on nasal surface\nB) Deposition on oral surface, resorption on nasal surface\nC) Uniform deposition on both surfaces\nD) Sutural push from vomer alone',
      correctAnswer: 'B) Deposition on oral surface, resorption on nasal surface',
      explanationHook: 'Inner/concave oral side = deposition; outer/convex nasal side = resorption.',
      attemptStatus: 'Guessed',
      wrongCount: 0,
      guessCount: 1,
      intervalDays: 2,
      lastAttempted: '2026-12-26',
      nextDueDate: '2026-12-28',
      suggestedStatus: 'Attempted-Guessed',
      readyState: 'READY'
    },
    {
      matchKey: 'NEET_MDS_2025.pdf|08|11',
      compositeKey: 'ORTHO|08|2025|11',
      matchType: 'DIRECT',
      pdfName: 'NEET_MDS_2025.pdf',
      pdfPage: '8',
      qNo: '11',
      year: '2025',
      subject: 'ORTHO',
      topic: 'Growth_and_Development',
      matchedSubject: 'ORTHO',
      matchedTopic: 'Growth_and_Development',
      questionStem: 'In Moss’s functional matrix theory, translation (secondary displacement) of the maxilla is primarily governed by the:',
      optionsABCD: 'A) Periosteal matrix\nB) Capsular matrix\nC) Sutural ligament\nD) Nasal septal cartilage',
      correctAnswer: 'B) Capsular matrix',
      explanationHook: 'Capsular = translation (position); Periosteal = transformation (shape/size).',
      attemptStatus: '',
      wrongCount: 0,
      guessCount: 0,
      intervalDays: 0,
      lastAttempted: '',
      nextDueDate: '',
      suggestedStatus: 'Suggested',
      readyState: 'READY'
    },
    {
      matchKey: 'NEET_MDS_2022.pdf|31|77',
      compositeKey: 'ORTHO|31|2022|77',
      matchType: 'INDIRECT',
      pdfName: 'NEET_MDS_2022.pdf',
      pdfPage: '31',
      qNo: '77',
      year: '2022',
      subject: 'ORTHO',
      topic: 'Growth_and_Development',
      matchedSubject: 'ORTHO',
      matchedTopic: 'Growth_and_Development',
      questionStem: 'A child with pituitary dwarfism shows delayed dental eruption primarily due to deficiency of:',
      optionsABCD: 'A) Thyroxine\nB) Somatotropin (GH)\nC) Calcitonin\nD) Parathormone',
      correctAnswer: 'B) Somatotropin (GH)',
      explanationHook: 'Cross-subject endocrine link (P+M / PATHO + ORTHO growth delay).',
      attemptStatus: '',
      wrongCount: 0,
      guessCount: 0,
      intervalDays: 0,
      lastAttempted: '',
      nextDueDate: '',
      suggestedStatus: 'Suggested',
      readyState: 'PENDING'
    },
    {
      matchKey: 'NEET_MDS_2025.pdf|22|64',
      compositeKey: 'OP|22|2025|64',
      matchType: 'DIRECT',
      pdfName: 'NEET_MDS_2025.pdf',
      pdfPage: '22',
      qNo: '64',
      year: '2025',
      subject: 'OP',
      topic: 'Odontogenic_Tumors',
      matchedSubject: 'OP',
      matchedTopic: 'Odontogenic_Tumors',
      questionStem: 'Vickers-Gorlin histologic criteria are classic for which odontogenic tumor?',
      optionsABCD: 'A) Ameloblastoma\nB) Adenomatoid odontogenic tumor\nC) Pindborg tumor (CEOT)\nD) Odontogenic myxoma',
      correctAnswer: 'A) Ameloblastoma',
      explanationHook: 'Tall columnar ameloblast-like cells, reverse nuclear polarization, subnuclear vacuolization.',
      attemptStatus: 'Wrong',
      wrongCount: 1,
      guessCount: 0,
      intervalDays: 1,
      lastAttempted: '2026-12-27',
      nextDueDate: '2026-12-28',
      suggestedStatus: 'Attempted-Wrong',
      readyState: 'READY'
    },
    {
      matchKey: 'ORTHO_PYQ_Pack.pdf|9|33',
      compositeKey: 'ORTHO|9|2021|33',
      matchType: 'DIRECT',
      pdfName: 'ORTHO_PYQ_Pack.pdf',
      pdfPage: '9',
      qNo: '33',
      year: '2021',
      subject: 'ORTHO',
      topic: 'Introduction, Growth & Development, Classification & Cephalometry',
      matchedSubject: 'ORTHO',
      matchedTopic: 'Introduction, Growth & Development, Classification & Cephalometry',
      questionStem: '',
      stem: '',
      stemPending: true,
      optionsABCD: '',
      correctAnswer: '',
      explanationHook: '',
      whatNotesSay: 'Compare Steiner ANB vs Wits appraisal & Angle classification.',
      attemptStatus: '',
      wrongCount: 0,
      guessCount: 0,
      intervalDays: 0,
      lastAttempted: '',
      nextDueDate: '',
      suggestedStatus: 'Suggested',
      readyState: 'READY'
    }
  ],

  endSummaries: []
};
