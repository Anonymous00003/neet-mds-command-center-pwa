/* ==========================================================================
   NEET MDS 2027 Command Center — Preview Seed Data (Dry-Run / Offline Demo)
   Mirrors the exact columns & rules of Study Tracker v4, PYQ Master, and
   Skeleton Master. Replaced automatically once Apps Script URL syncs live.
   ========================================================================== */

export const INITIAL_SEED_DATA = {
  isPreviewData: true,
  lastPulledAt: null,
  tracker: {
    asOfDate: '2026-12-28',
    releasedHrs: 424.6,
    watchedHrs: 31.9,
    leftHrs: 392.7,
    projectedRemainingReleaseHrs: 85.0,
    forecastFinishDate: '2027-04-25',
    currentMockAvgPct: 63.8,
    subjectStats: {
      'OP':      { subject: 'OP',      lectureHrs: 33.8, watchedHrs: 0.0,  leftHrs: 33.8, donePct: '0%',  goatTotal: 0,   goatDone: 0, goatLeft: 0 },
      'P+M':     { subject: 'P+M',     lectureHrs: 40.4, watchedHrs: 0.0,  leftHrs: 40.4, donePct: '0%',  goatTotal: 0,   goatDone: 0, goatLeft: 0 },
      'GEN SX':  { subject: 'GEN SX',  lectureHrs: 24.3, watchedHrs: 4.2,  leftHrs: 20.1, donePct: '17%', goatTotal: 0,   goatDone: 0, goatLeft: 0 },
      'DADH':    { subject: 'DADH',    lectureHrs: 22.3, watchedHrs: 0.0,  leftHrs: 22.3, donePct: '0%',  goatTotal: 0,   goatDone: 0, goatLeft: 0 },
      'CONS':    { subject: 'CONS',    lectureHrs: 21.7, watchedHrs: 13.5, leftHrs: 8.2,  donePct: '62%', goatTotal: 0,   goatDone: 0, goatLeft: 0 },
      'PROSTHO': { subject: 'PROSTHO', lectureHrs: 21.2, watchedHrs: 0.0,  leftHrs: 21.2, donePct: '0%',  goatTotal: 0,   goatDone: 0, goatLeft: 0 },
      'PERIO':   { subject: 'PERIO',   lectureHrs: 20.0, watchedHrs: 0.0,  leftHrs: 20.0, donePct: '0%',  goatTotal: 0,   goatDone: 0, goatLeft: 0 },
      'PEDO':    { subject: 'PEDO',    lectureHrs: 20.9, watchedHrs: 0.0,  leftHrs: 20.9, donePct: '0%',  goatTotal: 0,   goatDone: 0, goatLeft: 0 },
      'OS':      { subject: 'OS',      lectureHrs: 0.0,  watchedHrs: 0.0,  leftHrs: 0.0,  donePct: '0%',  goatTotal: 0,   goatDone: 0, goatLeft: 0 },
      'PHD':     { subject: 'PHD',     lectureHrs: 27.7, watchedHrs: 0.0,  leftHrs: 27.7, donePct: '0%',  goatTotal: 0,   goatDone: 0, goatLeft: 0 },
      'BIOCHEM': { subject: 'BIOCHEM', lectureHrs: 29.0, watchedHrs: 0.0,  leftHrs: 29.0, donePct: '0%',  goatTotal: 0,   goatDone: 0, goatLeft: 0 },
      'PATHO':   { subject: 'PATHO',   lectureHrs: 0.0,  watchedHrs: 0.0,  leftHrs: 0.0,  donePct: '0%',  goatTotal: 0,   goatDone: 0, goatLeft: 0 },
      'MICRO':   { subject: 'MICRO',   lectureHrs: 2.1,  watchedHrs: 0.0,  leftHrs: 2.1,  donePct: '0%',  goatTotal: 0,   goatDone: 0, goatLeft: 0 },
      'ANAT':    { subject: 'ANAT',    lectureHrs: 30.6, watchedHrs: 0.0,  leftHrs: 30.6, donePct: '0%',  goatTotal: 0,   goatDone: 0, goatLeft: 0 },
      'PHARMA':  { subject: 'PHARMA',  lectureHrs: 51.1, watchedHrs: 7.7,  leftHrs: 43.4, donePct: '15%', goatTotal: 0,   goatDone: 0, goatLeft: 0 },
      'DM':      { subject: 'DM',      lectureHrs: 37.7, watchedHrs: 0.0,  leftHrs: 37.7, donePct: '0%',  goatTotal: 0,   goatDone: 0, goatLeft: 0 },
      'OMR':     { subject: 'OMR',     lectureHrs: 32.2, watchedHrs: 0.0,  leftHrs: 32.2, donePct: '0%',  goatTotal: 0,   goatDone: 0, goatLeft: 0 },
      'ORTHO':   { subject: 'ORTHO',   lectureHrs: 9.8,  watchedHrs: 6.6,  leftHrs: 3.2,  donePct: '68%', goatTotal: 529, goatDone: 0, goatLeft: 529 }
    },
    watchPlan: [
      {
        subject: 'CONS',
        watchMin: 159,
        from: 'Lec 6 (CONS Lecture 6) @ 0 min',
        to: 'Lec 6 (CONS Lecture 6) @ 2h 39m',
        quizMin: 30,
        wbPages: '13',
        goatQs: '-',
        mockStatus: 'Mock window closed',
        leftHrs: 8.2,
        pct: 62
      },
      {
        subject: 'PHARMA',
        watchMin: 123,
        from: 'Lec 6 (PHARMA Lecture - ANS 01) @ 30 min',
        to: 'Lec 8 (PHARMA Lecture - ANS 03) @ 7 min',
        quizMin: 2,
        wbPages: '-',
        goatQs: '-',
        mockStatus: 'No mock set',
        leftHrs: 43.4,
        pct: 15
      }
    ],
    revisions: [
      {
        id: 'REV_ORTHO_GD_R2',
        subject: 'ORTHO',
        topic: 'Growth_and_Development',
        stage: 'R2',
        ladder: 'Standard',
        dueDate: '2026-12-25',
        sessionDate: '2026-12-18',
        reserveCount: 2,
        status: 'pending'
      },
      {
        id: 'REV_OP_OT_R1',
        subject: 'OP',
        topic: 'Odontogenic_Tumors',
        stage: 'R1',
        ladder: 'Standard',
        dueDate: '2026-12-26',
        sessionDate: '2026-12-23',
        reserveCount: 1,
        status: 'pending'
      },
      {
        id: 'REV_ORTHO_CEPH_R1',
        subject: 'ORTHO',
        topic: 'Cephalometrics',
        stage: 'R1',
        ladder: 'Standard',
        dueDate: '2026-12-27',
        sessionDate: '2026-12-24',
        reserveCount: 0,
        status: 'pending'
      },
      {
        id: 'REV_PHARMA_LA_R3',
        subject: 'PHARMA',
        topic: 'Local_Anesthetics',
        stage: 'R3',
        ladder: 'Standard',
        dueDate: '2026-12-27',
        sessionDate: '2026-12-06',
        reserveCount: 3,
        status: 'pending'
      },
      {
        id: 'REV_DADH_ERUPT_R2',
        subject: 'DADH',
        topic: 'Tooth_Eruption_Chronology',
        stage: 'R2',
        ladder: 'Standard',
        dueDate: '2026-12-29',
        sessionDate: '2026-12-22',
        reserveCount: 1,
        status: 'pending'
      }
    ],
    mocks: [
      {
        id: 'MOCK_ST_05',
        name: 'Subject Test 05 — ORTHO',
        openDate: '2026-12-25',
        closeDate: '2026-12-31',
        totalQs: 100,
        leftHrsNeeded: 2.8,
        status: 'OPEN'
      },
      {
        id: 'MOCK_GT_03',
        name: 'Grand Test 03 — Full Paper',
        openDate: '2027-01-02',
        closeDate: '2027-01-08',
        totalQs: 240,
        leftHrsNeeded: 4.5,
        status: 'UPCOMING'
      },
      {
        id: 'MOCK_ST_06',
        name: 'Subject Test 06 — PERIO + PHD',
        openDate: '2027-01-10',
        closeDate: '2027-01-16',
        totalQs: 100,
        leftHrsNeeded: 1.9,
        status: 'UPCOMING'
      }
    ]
  },

  noteCoverage: [
    {
      subject: 'ORTHO',
      topic: 'Growth_and_Development',
      notesPages: '1–5',
      dateAdded: '2026-12-18',
      pyqIndexedThrough: '2026',
      totalQs: 12,
      pyqHitsCount: 5,
      deltaScanStatus: 'Current',
      lastDeltaScan: '2026-12-24',
      docId: '',
      docUrl: '',
      syncStatus: 'Preview'
    },
    {
      subject: 'ORTHO',
      topic: 'Cephalometrics',
      notesPages: '6–11',
      dateAdded: '2026-12-22',
      pyqIndexedThrough: '2026',
      totalQs: 6,
      pyqHitsCount: 3,
      deltaScanStatus: 'Delta Pending',
      lastDeltaScan: '2026-12-22',
      docId: '',
      docUrl: '',
      syncStatus: 'Preview'
    },
    {
      subject: 'OP',
      topic: 'Odontogenic_Tumors',
      notesPages: '1–6',
      dateAdded: '2026-12-23',
      pyqIndexedThrough: '2026',
      totalQs: 7,
      pyqHitsCount: 4,
      deltaScanStatus: 'Current',
      lastDeltaScan: '2026-12-25',
      docId: '',
      docUrl: '',
      syncStatus: 'Preview'
    }
  ],

  skeletonRows: [
    // ORTHO — Growth_and_Development (10 core rows + 2 MB rows inserted right after 5.3)
    {
      subject: 'ORTHO',
      topic: 'Growth_and_Development',
      page: '1',
      qNo: '1.1',
      badges: '🔥📌[2024, 2021, 2018]',
      question: 'According to **Scammon’s growth curves**, which tissue reaches **~200%** of adult size around age 10–12 before regressing?',
      answer: '**Lymphoid tissue** (peaks near age 10–12, then involutes to 100% by adulthood).',
      pyqTwist: '📌 PYQ Breakdown (2024):\n- A) Neural — reaches 90% by age 6–7\n- B) **Lymphoid** — peaks at 200% near puberty\n- C) General — S-shaped curve\n- D) Genital — rapid rise only at puberty',
      pyqYears: '2024, 2021, 2018',
      revisionStatus: 'Reviewed',
      reserveTag: '',
      missType: '',
      isMB: false
    },
    {
      subject: 'ORTHO',
      topic: 'Growth_and_Development',
      page: '1',
      qNo: '1.2',
      badges: '🔥🔢',
      question: '**Cephalocaudal gradient of growth**: at birth, the **head** represents ____% of total body height, reducing to ____% in adults.',
      answer: '**30%** at birth → **12%** in adults.',
      pyqTwist: 'Trap: Mandible grows **more and longer** than maxilla due to cephalocaudal gradient (away from cranium).',
      pyqYears: '2022',
      revisionStatus: 'Not Started',
      reserveTag: 'yellow',
      missType: 'Recall',
      isMB: false
    },
    {
      subject: 'ORTHO',
      topic: 'Growth_and_Development',
      page: '2',
      qNo: '2.1a',
      badges: '⚠️🧠',
      question: 'Name the **three primary mechanisms** of bone growth according to **Enlow**.',
      answer: '**Remodeling** (cortical drift), **Displacement** (primary vs secondary), and **Apposition/Resorption**.',
      pyqTwist: 'Note verbatim mnemonic 🧠: **"R-D"** — Drift changes shape/location of the bone itself; Displacement moves the entire bone away.',
      pyqYears: '',
      revisionStatus: 'Not Started',
      reserveTag: '',
      missType: '',
      isMB: false
    },
    {
      subject: 'ORTHO',
      topic: 'Growth_and_Development',
      page: '2',
      qNo: '2.1b',
      badges: '🔥⚠️📌[2023, 2019]',
      question: 'In the **Enlow’s V-principle**, bone deposition occurs on the ____ surface and resorption on the ____ surface.',
      answer: 'Deposition on the **inner (concave)** surface; resorption on the **outer (convex)** surface — moving the V toward its wide open end.',
      pyqTwist: 'Exam flip-word: **Palate** moves downward by **deposition on oral side** & **resorption on nasal side**.',
      pyqYears: '2023, 2019',
      revisionStatus: 'Not Started',
      reserveTag: 'red',
      missType: 'Trap',
      isMB: false
    },
    {
      subject: 'ORTHO',
      topic: 'Growth_and_Development',
      page: '3',
      qNo: '3.1',
      badges: '🔥📌[2025, 2020]',
      question: 'Which **functional matrix theory** component drives **secondary displacement** of the maxilla?',
      answer: '**Capsular matrix** (enclosing functional spaces: oronasopharyngeal cavity + brain).',
      pyqTwist: 'Periosteal matrix causes **transformation (size/shape)**; Capsular matrix causes **translation (spatial position)**.',
      pyqYears: '2025, 2020',
      revisionStatus: 'Not Started',
      reserveTag: '',
      missType: '',
      isMB: false
    },
    {
      subject: 'ORTHO',
      topic: 'Growth_and_Development',
      page: '3',
      qNo: '3.2',
      badges: '🔢⚠️',
      question: '**Spheno-occipital synchondrosis** closes around age ____ in females and ____ in males.',
      answer: '**13–15 yrs** in females; **16–18 yrs** in males (last synchondrosis to fuse; some refs cite up to 20 yrs [?]).',
      pyqTwist: 'TRAP: **Spheno-ethmoidal** fuses by age 6–7; **Intersphenoid** fuses at birth.',
      pyqYears: '2021',
      revisionStatus: 'Not Started',
      reserveTag: '',
      missType: '',
      isMB: false
    },
    {
      subject: 'ORTHO',
      topic: 'Growth_and_Development',
      page: '4',
      qNo: '4.1',
      badges: '🔥💡',
      question: 'What is the **last dimension** of the dental arch/face to complete growth (**3-plane sequence**)?',
      answer: '**Vertical (Height)** — sequence is **Width → Length (AP) → Height (Vertical)**.',
      pyqTwist: '💡 HELP hook: **W-L-H** — widen the **door** first, lengthen the **hallway**, then raise the **ceiling**.',
      pyqYears: '2022, 2017',
      revisionStatus: 'Not Started',
      reserveTag: '',
      missType: '',
      isMB: false
    },
    {
      subject: 'ORTHO',
      topic: 'Growth_and_Development',
      page: '4',
      qNo: '4.2',
      badges: '📌[2020]',
      question: '**Björk’s implant studies** proved which mandibular structure is **NOT** a stable superimposition landmark?',
      answer: '**Lower border of mandible / gonion / coronoid process** (they remodel extensively).',
      pyqTwist: 'Stable Björk structures: **anterior chin contour**, **inner cortical plate of symphysis**, **mandibular canal**, **crypt of 3rd molar** before root formation.',
      pyqYears: '2020',
      revisionStatus: 'Not Started',
      reserveTag: '',
      missType: '',
      isMB: false
    },
    {
      subject: 'ORTHO',
      topic: 'Growth_and_Development',
      page: '5',
      qNo: '5.1',
      badges: '🔥',
      question: '**Sicher’s Sutural Theory** holds that ____ are the primary **independent centers** of growth.',
      answer: '**Sutures** (later disproved when transplanted sutures failed to grow without functional forces).',
      pyqTwist: 'Compare: **Scott** = Nasal septum/cartilage; **Moss** = Functional matrix; **Van Limborgh** = Multifactorial.',
      pyqYears: '',
      revisionStatus: 'Not Started',
      reserveTag: '',
      missType: '',
      isMB: false
    },
    {
      subject: 'ORTHO',
      topic: 'Growth_and_Development',
      page: '5',
      qNo: '5.3',
      badges: '🔥🔢📌[2024]',
      question: 'According to **Björk**, **forward (anterior) mandibular rotation** increases risk of ____ bite and decreases ____ facial height.',
      answer: '**Deep bite**; decreases **lower anterior facial height**.',
      pyqTwist: 'Short-face / counterclockwise rotator = deep bite + thick symphysis + curved mandibular canal.',
      pyqYears: '2024',
      revisionStatus: 'Not Started',
      reserveTag: '',
      missType: '',
      isMB: false
    },
    // Mixed Bag append numbering placed cleanly right after last row (5.3) of Growth_and_Development!
    {
      subject: 'ORTHO',
      topic: 'Growth_and_Development',
      page: '5',
      qNo: 'MB(1.18) 1',
      badges: '🔥📌[MB1.18, 2023]',
      question: '**Servosystem theory** of facial growth was proposed by ____ and emphasizes ____ control of condylar growth.',
      answer: '**Petrovic (1970)**; emphasizes **cybernetic / hormonal + occlusal feedback** controlling LPM activity and condylar cartilage.',
      pyqTwist: '📌 PYQ Breakdown (MB 1.18):\n- A) Moss — Functional matrix\n- B) Scott — Cartilaginous theory\n- C) **Petrovic** — Servosystem (cybernetic feedback)\n- D) Enlow — Counterpart principle',
      pyqYears: 'MB1.18, 2023',
      revisionStatus: 'Not Started',
      reserveTag: '',
      missType: '',
      isMB: true,
      mbSource: 'Mixed Bag PDF 1, Q18'
    },
    {
      subject: 'ORTHO',
      topic: 'Growth_and_Development',
      page: '5',
      qNo: 'MB(1.18) 2',
      badges: '⚠️📌[MB1.18]',
      question: 'In **Van Limborgh’s multifactorial theory**, **local epigenetic factors** include ____ while **general genetic factors** act via ____.',
      answer: 'Local epigenetic = **adjacent structures (tongue, muscles, brain)**; General genetic = **intrinsic cartilage/periosteal growth**.',
      pyqTwist: 'TRAP: General epigenetic = **hormones**; Local environmental = **occlusal forces / habits**.',
      pyqYears: 'MB1.18',
      revisionStatus: 'Not Started',
      reserveTag: '',
      missType: '',
      isMB: true,
      mbSource: 'Mixed Bag PDF 1, Q18'
    },

    // ORTHO — Cephalometrics (6 rows)
    {
      subject: 'ORTHO',
      topic: 'Cephalometrics',
      page: '6',
      qNo: '6.1',
      badges: '🔥🔢📌[2025, 2021]',
      question: 'Normal **ANB angle** in **Steiner’s analysis** is ____°, and values **>4°** indicate skeletal ____.',
      answer: '**2°** (range 0–4°); **>4°** indicates **Skeletal Class II**.',
      pyqTwist: 'TRAP: ANB depends on **Nasion position** and **SN plane inclination** — cross-check with **Wits appraisal**.',
      pyqYears: '2025, 2021',
      revisionStatus: 'Not Started',
      reserveTag: '',
      missType: '',
      isMB: false
    },
    {
      subject: 'ORTHO',
      topic: 'Cephalometrics',
      page: '6',
      qNo: '6.2',
      badges: '⚠️',
      question: 'In **Downs analysis**, the **Frankfort Horizontal (FH)** plane connects ____ to ____.',
      answer: '**Porion** (superior border of EAM) to **Orbitale** (lowest point of infraorbital rim).',
      pyqTwist: 'Do NOT confuse with **S-N plane** (anterior cranial base).',
      pyqYears: '2022',
      revisionStatus: 'Not Started',
      reserveTag: '',
      missType: '',
      isMB: false
    },
    {
      subject: 'ORTHO',
      topic: 'Cephalometrics',
      page: '7',
      qNo: '7.1',
      badges: '🔥🔢',
      question: 'Normal **IMPA** (Incisor Mandibular Plane Angle) in **Tweed’s triangle** is ____°.',
      answer: '**90°** (range 87–92°; FMA = **25°**, FMIA = **65°**).',
      pyqTwist: 'Check sum: `FMA (25) + IMPA (90) + FMIA (65) = 180°`.',
      pyqYears: '2023, 2019',
      revisionStatus: 'Not Started',
      reserveTag: '',
      missType: '',
      isMB: false
    },
    {
      subject: 'ORTHO',
      topic: 'Cephalometrics',
      page: '7',
      qNo: '7.2',
      badges: '⚠️📌[2020]',
      question: '**Wits appraisal** drops perpendiculars from **Point A** and **Point B** onto the ____ plane.',
      answer: '**Functional occlusal plane**.',
      pyqTwist: 'Mean: **Females = 0 mm**, **Males = -1 mm** (BO slightly ahead of AO).',
      pyqYears: '2020',
      revisionStatus: 'Not Started',
      reserveTag: '',
      missType: '',
      isMB: false
    },
    {
      subject: 'ORTHO',
      topic: 'Cephalometrics',
      page: '8',
      qNo: '8.1',
      badges: '🔢',
      question: 'Standard **source-to-object (mid-sagittal plane)** distance in lateral cephalometry is ____ feet (____ cm).',
      answer: '**5 feet** (**152.4 cm**); film-to-object ~15 cm.',
      pyqTwist: 'Magnification factor is typically **~8–10%**.',
      pyqYears: '2018',
      revisionStatus: 'Not Started',
      reserveTag: '',
      missType: '',
      isMB: false
    },
    {
      subject: 'ORTHO',
      topic: 'Cephalometrics',
      page: '9',
      qNo: '9.1',
      badges: '🔥',
      question: '**Björk’s cranial base** superimposition uses ____ point as the stable registration point.',
      answer: '**Sella (S)** along the **S-N** line (or anterior cranial base cribriform plate / ethmoid triad).',
      pyqTwist: 'Best anatomical superimposition uses **De Coster’s line** (anterior cranial base).',
      pyqYears: '',
      revisionStatus: 'Not Started',
      reserveTag: '',
      missType: '',
      isMB: false
    },

    // OP — Odontogenic_Tumors
    {
      subject: 'OP',
      topic: 'Odontogenic_Tumors',
      page: '1',
      qNo: '1.1',
      badges: '🔥📌[2025, 2022, 2019]',
      question: '**Vickers-Gorlin criteria** are pathognomonic histologic features of ____.',
      answer: '**Ameloblastoma** (palisading, hyperchromatic nuclei, reverse polarization, subnuclear vacuolization).',
      pyqTwist: '📌 PYQ Breakdown (2025):\n- A) **Ameloblastoma** — tall columnar ameloblast-like cells with reverse polarity\n- B) AOT — rosette-like ductal structures\n- C) CEOT — Liesegang rings\n- D) Odontoma — enamel/dentin/cementum',
      pyqYears: '2025, 2022, 2019',
      revisionStatus: 'Reviewed',
      reserveTag: '',
      missType: '',
      isMB: false
    },
    {
      subject: 'OP',
      topic: 'Odontogenic_Tumors',
      page: '2',
      qNo: '2.1',
      badges: '🔥⚠️📌[2024, 2020]',
      question: '**Adenomatoid Odontogenic Tumor (AOT)** is classically nicknamed the **“Two-Thirds Tumor”** — list 2 key site/age facts.',
      answer: '**Anterior maxilla**, **2nd decade (teens)**, **females**, impacted **maxillary canine**.',
      pyqTwist: 'TRAP: AOT is **encapsulated** → treated by **conservative enucleation** (negligible recurrence).',
      pyqYears: '2024, 2020',
      revisionStatus: 'Not Started',
      reserveTag: 'yellow',
      missType: 'Trap',
      isMB: false
    },
    {
      subject: 'OP',
      topic: 'Odontogenic_Tumors',
      page: '3',
      qNo: '3.1',
      badges: '🔥📌[2023]',
      question: '**Liesegang rings** (concentric calcifications) + **Congo red positive amyloid** are diagnostic of ____.',
      answer: '**CEOT (Pindborg tumor)** — Calcifying Epithelial Odontogenic Tumor.',
      pyqTwist: 'Radiograph shows **“driven snow”** appearance around impacted mandibular molar.',
      pyqYears: '2023',
      revisionStatus: 'Not Started',
      reserveTag: '',
      missType: '',
      isMB: false
    },
    {
      subject: 'OP',
      topic: 'Odontogenic_Tumors',
      page: '4',
      qNo: '4.1',
      badges: '⚠️',
      question: '**Odontogenic Myxoma** shows a ____ (“____”) radiographic appearance with **fine straight septa**.',
      answer: '**Soap-bubble / Tennis racket / Step-ladder** radiolucency with **straight angular septa**.',
      pyqTwist: 'Compare: Ameloblastoma septa are **curved**; Myxoma septa are **straight/angular**.',
      pyqYears: '2021',
      revisionStatus: 'Not Started',
      reserveTag: '',
      missType: '',
      isMB: false
    },
    {
      subject: 'OP',
      topic: 'Odontogenic_Tumors',
      page: '5',
      qNo: '5.1',
      badges: '🔥🔢',
      question: 'Which histologic variant of **ameloblastoma** carries the **highest recurrence rate**?',
      answer: '**Follicular** (and **Granular cell** has high metastasis/recurrence risk in older textbooks [?]); **Plexiform** is less aggressive.',
      pyqTwist: 'Always check if question asks **intraosseous vs unicystic** (mural unicystic behaves like solid multicystic!).',
      pyqYears: '2019',
      revisionStatus: 'Not Started',
      reserveTag: '',
      missType: '',
      isMB: false
    }
  ],

  examinerSummaries: {
    'ORTHO::Growth_and_Development': {
      mustLock: [
        'Scammon curves: **Lymphoid = 200%** at age 10–12; **Neural = 90%** by age 6–7.',
        'Enlow V-principle: **deposition inside (concave)**, **resorption outside (convex)**.',
        'Moss Functional Matrix: **Capsular = Translation** (secondary displacement); **Periosteal = Transformation** (remodeling).',
        '3D growth completion order: **Width → Length (AP) → Height (Vertical)**.'
      ],
      traps: [
        'Spheno-occipital synchondrosis closes at **13–15F / 16–18M** vs. spheno-ethmoidal **6–7 yrs** vs. intersphenoid **at birth**.',
        'Primary displacement = pushed by **its own bone growth** (condyle/tuberosity); Secondary = pushed by **adjacent bone** (cranial base).',
        'Björk implants: **lower mandibular border remodels** — NOT stable for superimposition!'
      ],
      buzzwords: [
        {
          buzzword: 'Cybernetic / occlusal feedback loop',
          pick: 'Petrovic Servosystem theory',
          wrongOpt: 'Moss Functional Matrix',
          flipWord: 'capsular/periosteal matrix'
        },
        {
          buzzword: '200% peak at age 10–12',
          pick: 'Lymphoid tissue curve',
          wrongOpt: 'Neural curve',
          flipWord: '90% complete by age 6'
        },
        {
          buzzword: 'Anterior/forward mandibular rotation',
          pick: 'Deep bite + decreased LAFH',
          wrongOpt: 'Open bite + increased LAFH',
          flipWord: 'backward/posterior rotation'
        }
      ],
      recent2017Plus: [
        '2025: Functional matrix capsular vs periosteal distinction tested conceptually.',
        '2024: Scammon curve % values & Björk anterior rotation bite type.',
        '2023: Enlow V-principle oral vs nasal palatal remodeling & Petrovic servosystem (MB 1.18).'
      ]
    },
    'ORTHO::Cephalometrics': {
      mustLock: [
        'Tweed Triangle: **FMA 25° + IMPA 90° + FMIA 65° = 180°**.',
        'Steiner ANB normal: **2°** (0–4°); **>4° = Class II**, **<0° = Class III**.',
        'Wits uses **Functional Occlusal Plane** (eliminates Nasion tilt error).'
      ],
      traps: [
        'FH plane = **Porion–Orbitale** (anatomic vs machine porion difference).',
        'Source-to-object distance = **5 feet (152.4 cm)**; NOT object-to-film.'
      ],
      buzzwords: [
        {
          buzzword: 'Perpendicular from A & B to occlusal plane',
          pick: 'Wits appraisal',
          wrongOpt: 'Steiner ANB',
          flipWord: 'angle at Nasion (SNA - SNB)'
        }
      ],
      recent2017Plus: [
        '2025: ANB skeletal Class II cutoff >4°.',
        '2023: Tweed triangle diagnostic angle calculation.'
      ]
    },
    'OP::Odontogenic_Tumors': {
      mustLock: [
        'Ameloblastoma = **Vickers-Gorlin** + **curved** soap-bubble septa.',
        'AOT = **Two-thirds tumor** (anterior maxilla, teen female, impacted canine, encapsulated).',
        'CEOT (Pindborg) = **Liesegang rings + amyloid + driven snow**.'
      ],
      traps: [
        'Straight/angular tennis-racket septa = **Odontogenic Myxoma** (NOT ameloblastoma).',
        'Unicystic **mural** ameloblastoma requires resection like solid multicystic.'
      ],
      buzzwords: [
        {
          buzzword: 'Reverse polarization + subnuclear vacuolization',
          pick: 'Ameloblastoma (Vickers-Gorlin)',
          wrongOpt: 'AOT',
          flipWord: 'rosette ductal pattern'
        },
        {
          buzzword: 'Driven snow + Congo red apple-green birefringence',
          pick: 'CEOT (Pindborg tumor)',
          wrongOpt: 'Calcifying odontogenic cyst',
          flipWord: 'ghost cells'
        }
      ],
      recent2017Plus: [
        '2025: Vickers-Gorlin histologic criteria.',
        '2024: AOT conservative enucleation vs ameloblastoma margin resection.',
        '2023: CEOT Liesegang rings & driven-snow radiograph.'
      ]
    }
  },

  pyqHits: [
    {
      compositeKey: 'ORTHO|1|2024|Q42',
      subject: 'ORTHO',
      topic: 'Growth_and_Development',
      year: '2024',
      qNo: 'Q42',
      pdfPage: '1',
      readyState: 'READY',
      priority: 'HIGH',
      stem: 'Which tissue curve in Scammon’s graph exceeds 100% of adult size during childhood?',
      options: {
        A: 'Neural tissue',
        B: 'Lymphoid tissue',
        C: 'General skeletal tissue',
        D: 'Genital tissue'
      },
      correct: 'B',
      answerSource: 'PYQ_INDEX (Official)',
      buzzTrap: '200% peak ~10–12 yrs = Lymphoid; 90% by 6 yrs = Neural.',
      suggestedStatus: 'Suggested'
    },
    {
      compositeKey: 'ORTHO|5|MB1|Q18',
      subject: 'ORTHO',
      topic: 'Growth_and_Development',
      year: 'MB1.18',
      qNo: 'Q18',
      pdfPage: '5',
      readyState: 'READY',
      priority: 'HIGH',
      stem: 'Petrovic’s servosystem theory places primary cybernetic control of mandibular growth on:',
      options: {
        A: 'Primary nasal septum cartilage',
        B: 'Sutural tension across zygoma',
        C: 'Occlusal plane & lateral pterygoid feedback',
        D: 'Pure intrinsic genetic programming'
      },
      correct: 'C',
      answerSource: 'Mixed Bag PDF 1',
      buzzTrap: 'Cybernetic / comparator / feedback = Petrovic servosystem.',
      suggestedStatus: 'Suggested'
    },
    {
      compositeKey: 'ORTHO|14|2023|Q88',
      subject: 'ORTHO',
      topic: 'Biomechanics_Anchor_Loss',
      year: '2023',
      qNo: 'Q88',
      pdfPage: '14',
      readyState: 'PENDING',
      priority: 'MED',
      stem: 'Center of resistance of a single-rooted maxillary central incisor lies approximately at:',
      options: {
        A: 'Cervical margin',
        B: '1/3 to 1/2 distance from alveolar crest to apex',
        C: 'Root apex',
        D: 'Incisal third of crown'
      },
      correct: 'B',
      answerSource: 'PYQ_INDEX',
      buzzTrap: 'Not covered in Skeleton yet — hold until Biomechanics notes are uploaded.',
      suggestedStatus: 'Suggested'
    },
    {
      compositeKey: 'ORTHO|6|2025|Q19',
      subject: 'ORTHO',
      topic: 'Cephalometrics',
      year: '2025',
      qNo: 'Q19',
      pdfPage: '6',
      readyState: 'READY',
      priority: 'HIGH',
      stem: 'ANB angle > 4° on a lateral cephalogram most strongly indicates:',
      options: {
        A: 'Skeletal Class I',
        B: 'Skeletal Class II',
        C: 'Skeletal Class III',
        D: 'Pure dental open bite'
      },
      correct: 'B',
      answerSource: 'PYQ_INDEX',
      buzzTrap: 'Confirm with Wits when SN plane is tilted.',
      suggestedStatus: 'Suggested'
    },
    {
      compositeKey: 'OP|1|2025|Q11',
      subject: 'OP',
      topic: 'Odontogenic_Tumors',
      year: '2025',
      qNo: 'Q11',
      pdfPage: '1',
      readyState: 'READY',
      priority: 'HIGH',
      stem: 'Subnuclear vacuolization and reverse nuclear polarization of peripheral cells define:',
      options: {
        A: 'Ameloblastoma (Vickers-Gorlin)',
        B: 'Adenomatoid odontogenic tumor',
        C: 'Odontogenic myxoma',
        D: 'Cementoblastoma'
      },
      correct: 'A',
      answerSource: 'PYQ_INDEX',
      buzzTrap: 'Vickers-Gorlin = classic triad+ for Ameloblastoma.',
      suggestedStatus: 'Suggested'
    }
  ],

  summaryRecs: [
    {
      id: 'REC_MB1_18',
      action: 'Add',
      subject: 'ORTHO',
      topic: 'Growth_and_Development',
      section: 'Buzzwords -> 5-Sec Pick Rule',
      sourceRef: 'MB(1.18)',
      text: 'Cybernetic / occlusal feedback loop -> Pick Petrovic Servosystem | Wrong opt Moss would need "capsular/periosteal matrix"',
      status: 'pending'
    },
    {
      id: 'REC_2025_CEPH',
      action: 'Update',
      subject: 'ORTHO',
      topic: 'Cephalometrics',
      section: 'Recent Patterns (2017+ First)',
      sourceRef: 'PYQ 2025 Q19',
      text: 'Emphasize ANB > 4° Class II cutoff + SN tilt cross-check using Wits.',
      status: 'pending'
    }
  ],

  pyqSummary: {
    'OP':      { subject: 'OP',      total: 142, covered: 0,  notYet: 142, coveragePct: '0.0%',  aiGuess: 142, vvvTotal: 0, vvvCovered: 0, vvvPct: '', verdict: 'Add Extra Source', era2017Total: 0,  era2017Covered: 0, pendingPlaceholders: 0 },
    'P+M':     { subject: 'P+M',     total: 166, covered: 0,  notYet: 166, coveragePct: '0.0%',  aiGuess: 160, vvvTotal: 0, vvvCovered: 0, vvvPct: '', verdict: 'Add Extra Source', era2017Total: 0,  era2017Covered: 0, pendingPlaceholders: 0 },
    'GEN SX':  { subject: 'GEN SX',  total: 76,  covered: 0,  notYet: 76,  coveragePct: '0.0%',  aiGuess: 75,  vvvTotal: 0, vvvCovered: 0, vvvPct: '', verdict: 'Add Extra Source', era2017Total: 0,  era2017Covered: 0, pendingPlaceholders: 0 },
    'DADH':    { subject: 'DADH',    total: 62,  covered: 0,  notYet: 62,  coveragePct: '0.0%',  aiGuess: 61,  vvvTotal: 0, vvvCovered: 0, vvvPct: '', verdict: 'Add Extra Source', era2017Total: 0,  era2017Covered: 0, pendingPlaceholders: 0 },
    'CONS':    { subject: 'CONS',    total: 118, covered: 3,  notYet: 115, coveragePct: '2.5%',  aiGuess: 118, vvvTotal: 0, vvvCovered: 0, vvvPct: '', verdict: 'Add Extra Source', era2017Total: 8,  era2017Covered: 1, pendingPlaceholders: 4 },
    'PROSTHO': { subject: 'PROSTHO', total: 87,  covered: 0,  notYet: 87,  coveragePct: '0.0%',  aiGuess: 86,  vvvTotal: 0, vvvCovered: 0, vvvPct: '', verdict: 'Add Extra Source', era2017Total: 0,  era2017Covered: 0, pendingPlaceholders: 0 },
    'PERIO':   { subject: 'PERIO',   total: 80,  covered: 0,  notYet: 80,  coveragePct: '0.0%',  aiGuess: 80,  vvvTotal: 0, vvvCovered: 0, vvvPct: '', verdict: 'Add Extra Source', era2017Total: 0,  era2017Covered: 0, pendingPlaceholders: 0 },
    'PEDO':    { subject: 'PEDO',    total: 43,  covered: 0,  notYet: 43,  coveragePct: '0.0%',  aiGuess: 42,  vvvTotal: 0, vvvCovered: 0, vvvPct: '', verdict: 'Add Extra Source', era2017Total: 0,  era2017Covered: 0, pendingPlaceholders: 0 },
    'OS':      { subject: 'OS',      total: 61,  covered: 0,  notYet: 61,  coveragePct: '0.0%',  aiGuess: 60,  vvvTotal: 0, vvvCovered: 0, vvvPct: '', verdict: 'Add Extra Source', era2017Total: 0,  era2017Covered: 0, pendingPlaceholders: 0 },
    'PHD':     { subject: 'PHD',     total: 103, covered: 0,  notYet: 103, coveragePct: '0.0%',  aiGuess: 101, vvvTotal: 0, vvvCovered: 0, vvvPct: '', verdict: 'Add Extra Source', era2017Total: 0,  era2017Covered: 0, pendingPlaceholders: 0 },
    'BIOCHEM': { subject: 'BIOCHEM', total: 49,  covered: 0,  notYet: 49,  coveragePct: '0.0%',  aiGuess: 48,  vvvTotal: 0, vvvCovered: 0, vvvPct: '', verdict: 'Add Extra Source', era2017Total: 0,  era2017Covered: 0, pendingPlaceholders: 0 },
    'PATHO':   { subject: 'PATHO',   total: 61,  covered: 0,  notYet: 61,  coveragePct: '0.0%',  aiGuess: 58,  vvvTotal: 0, vvvCovered: 0, vvvPct: '', verdict: 'Add Extra Source', era2017Total: 0,  era2017Covered: 0, pendingPlaceholders: 0 },
    'MICRO':   { subject: 'MICRO',   total: 43,  covered: 0,  notYet: 43,  coveragePct: '0.0%',  aiGuess: 42,  vvvTotal: 0, vvvCovered: 0, vvvPct: '', verdict: 'Add Extra Source', era2017Total: 0,  era2017Covered: 0, pendingPlaceholders: 0 },
    'ANAT':    { subject: 'ANAT',    total: 55,  covered: 0,  notYet: 55,  coveragePct: '0.0%',  aiGuess: 48,  vvvTotal: 0, vvvCovered: 0, vvvPct: '', verdict: 'Add Extra Source', era2017Total: 0,  era2017Covered: 0, pendingPlaceholders: 0 },
    'PHARMA':  { subject: 'PHARMA',  total: 69,  covered: 0,  notYet: 69,  coveragePct: '0.0%',  aiGuess: 69,  vvvTotal: 0, vvvCovered: 0, vvvPct: '', verdict: 'Add Extra Source', era2017Total: 0,  era2017Covered: 0, pendingPlaceholders: 0 },
    'DM':      { subject: 'DM',      total: 89,  covered: 0,  notYet: 89,  coveragePct: '0.0%',  aiGuess: 88,  vvvTotal: 0, vvvCovered: 0, vvvPct: '', verdict: 'Add Extra Source', era2017Total: 0,  era2017Covered: 0, pendingPlaceholders: 0 },
    'OMR':     { subject: 'OMR',     total: 48,  covered: 0,  notYet: 48,  coveragePct: '0.0%',  aiGuess: 48,  vvvTotal: 0, vvvCovered: 0, vvvPct: '', verdict: 'Add Extra Source', era2017Total: 0,  era2017Covered: 0, pendingPlaceholders: 0 },
    'ORTHO':   { subject: 'ORTHO',   total: 302, covered: 35, notYet: 267, coveragePct: '11.6%', aiGuess: 302, vvvTotal: 0, vvvCovered: 0, vvvPct: '', verdict: 'Add Extra Source', era2017Total: 14, era2017Covered: 5, pendingPlaceholders: 19 }
  }
};
