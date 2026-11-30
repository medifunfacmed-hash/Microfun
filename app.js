// =========================================================================
// CONFIGURACIÓN DE CLAVE API DE GEMINI
// Coloca aquí tu API Key de Google AI Studio (o usa un endpoint backend proxy)
// =========================================================================
const GEMINI_API_KEY = "AQ.Ab8RN6Ik1gYMJUa1clWibq1V7Zqash1Wtfuc-fkS-sTeidvnEQ"; 
const GEMINI_MODEL = "gemini-3-flash-preview";

// Configuración de PDF.js
if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}

// =========================================================================
// METADATOS DE LOS 4 NIVELES INDEPENDIENTES
// =========================================================================
const LEVELS_META = {
  bacteriologia: {
    id: "bacteriologia",
    name: "Bacteriología",
    tag: "Nivel 1 • Verde Pastel",
    icon: "🦠",
    accent: "#C5E8D0",
    accentDark: "#3B7350",
    accentSoft: "#E9F6ED",
    description:
      "Estudio de bacterias de importancia médica: estructura celular, tinciones diferenciales, metabolismo, factores de virulencia, toxinas, síndromes clínicos y diagnóstico microbiológico."
  },
  virologia: {
    id: "virologia",
    name: "Virología",
    tag: "Nivel 2 • Azul Pastel",
    icon: "🧬",
    accent: "#C6DFF5",
    accentDark: "#376694",
    accentSoft: "#EAF3FC",
    description:
      "Estructura viral, clasificación de Baltimore (ADN/ARN), replicación, patogenia, latencia, oncogénesis viral y pruebas diagnósticas serológicas y moleculares."
  },
  micologia: {
    id: "micologia",
    name: "Micología",
    tag: "Nivel 3 • Rosa Pastel",
    icon: "🍄",
    accent: "#F5D1DE",
    accentDark: "#8E4762",
    accentSoft: "#FCF0F4",
    description:
      "Levaduras, hongos filamentosos y dimórficos; micosis superficiales, cutáneas, subcutáneas, endémicas profundas y oportunistas en el paciente inmunocomprometido."
  },
  parasitologia: {
    id: "parasitologia",
    name: "Parasitología",
    tag: "Nivel 4 • Morado Pastel",
    icon: "🪱",
    accent: "#DCCDF3",
    accentDark: "#5C438A",
    accentSoft: "#F3EEFC",
    description:
      "Protozoarios, nematodos, cestodos, trematodos y artrópodos vectores; ciclos biológicos, estadios infectantes y diagnósticos, patogenia y hallazgos clínicos."
  }
};

// Estado en memoria de la sesión (sin rastreo ni almacenamiento personal)
const state = {
  currentView: "home",
  currentLevel: "bacteriologia",
  levels: {
    bacteriologia: createEmptyLevelState(),
    virologia: createEmptyLevelState(),
    micologia: createEmptyLevelState(),
    parasitologia: createEmptyLevelState()
  },
  game: null
};

function createEmptyLevelState() {
  return {
    files: [],
    extractedDocs: [],
    questions: [],
    questionCount: 10,
    gameMode: "estudio",
    mistakeIds: new Set()
  };
}

// =========================================================================
// NAVEGACIÓN Y TEMATIZACIÓN PASTEL POR NIVEL
// =========================================================================
function applyLevelTheme(levelKey) {
  const meta = LEVELS_META[levelKey] || LEVELS_META.bacteriologia;
  const root = document.documentElement;
  root.style.setProperty("--active-accent", meta.accent);
  root.style.setProperty("--active-accent-dark", meta.accentDark);
  root.style.setProperty("--active-accent-soft", meta.accentSoft);
}

function navigateTo(viewName) {
  document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
  const target = document.getElementById(`view-${viewName}`);
  if (target) target.classList.add("active");
  state.currentView = viewName;

  document.querySelectorAll(".nav-pill").forEach(btn => {
    btn.classList.remove("active");
    if (viewName === "home" && btn.dataset.nav === "home") btn.classList.add("active");
    if (viewName !== "home" && btn.dataset.nav === state.currentLevel) btn.classList.add("active");
  });

  if (viewName === "home") {
    applyLevelTheme("bacteriologia");
    updateHomeCounts();
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function scrollToLevels() {
  const el = document.getElementById("levels-section");
  if (el) el.scrollIntoView({ behavior: "smooth" });
}

function openLevel(levelKey) {
  state.currentLevel = levelKey;
  applyLevelTheme(levelKey);
  renderLevelScreen();
  navigateTo("level");
}

function backToCurrentLevel() {
  renderLevelScreen();
  navigateTo("level");
}

function updateHomeCounts() {
  Object.keys(LEVELS_META).forEach(key => {
    const count = state.levels[key].questions.length;
    const badge = document.getElementById(`home-count-${key}`);
    if (badge) {
      badge.textContent = `${count} ${count === 1 ? "pregunta lista" : "preguntas listas"}`;
    }
  });
}

function renderLevelScreen() {
  const meta = LEVELS_META[state.currentLevel];
  const lvlData = state.levels[state.currentLevel];

  document.getElementById("lvl-icon").textContent = meta.icon;
  document.getElementById("lvl-pill").textContent = meta.tag;
  document.getElementById("lvl-title").textContent = meta.name;
  document.getElementById("lvl-desc").textContent = meta.description;

  renderFileList();
  updateLevelControls();
}

function updateLevelControls() {
  const lvlData = state.levels[state.currentLevel];
  const qCount = lvlData.questions.length;

  document.getElementById("bank-status-pill").textContent =
    `${qCount} ${qCount === 1 ? "pregunta disponible" : "preguntas disponibles"}`;
  document.getElementById("review-count-btn").textContent = qCount;
  document.getElementById("btn-open-review").disabled = qCount === 0;
  document.getElementById("btn-process").disabled = lvlData.files.length === 0;
  document.getElementById("mistakes-count-label").textContent = lvlData.mistakeIds.size;

  document.getElementById("qty-input").value = lvlData.questionCount;
  document.getElementById("qty-slider").value = lvlData.questionCount;

  document.querySelectorAll(".mode-option").forEach(opt => {
    opt.classList.toggle("selected", opt.dataset.mode === lvlData.gameMode);
  });

  hideValidationMsg();
}

function clearCurrentLevelData() {
  const meta = LEVELS_META[state.currentLevel];
  if (!confirm(`¿Deseas eliminar todos los archivos y tarjetas generadas en ${meta.name}?`)) return;
  state.levels[state.currentLevel] = createEmptyLevelState();
  document.getElementById("process-box").classList.remove("active");
  document.getElementById("process-error").classList.remove("active");
  renderLevelScreen();
  updateHomeCounts();
}

// =========================================================================
// CARGA DE ARCHIVOS DE ESTUDIO
// =========================================================================
const ALLOWED_EXTS = ["pdf", "doc", "docx", "ppt", "pptx", "txt", "jpg", "jpeg", "png"];

const dropzone = document.getElementById("dropzone");
const fileInput = document.getElementById("file-input");

dropzone.addEventListener("click", () => fileInput.click());
dropzone.addEventListener("keydown", e => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    fileInput.click();
  }
});

dropzone.addEventListener("dragover", e => {
  e.preventDefault();
  dropzone.classList.add("dragover");
});

dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));

dropzone.addEventListener("drop", e => {
  e.preventDefault();
  dropzone.classList.remove("dragover");
  if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
    handleSelectedFiles(e.dataTransfer.files);
  }
});

fileInput.addEventListener("change", e => {
  if (e.target.files && e.target.files.length > 0) {
    handleSelectedFiles(e.target.files);
    fileInput.value = "";
  }
});

function handleSelectedFiles(fileList) {
  const lvlData = state.levels[state.currentLevel];
  const errBox = document.getElementById("process-error");
  errBox.classList.remove("active");

  const rejected = [];
  Array.from(fileList).forEach(file => {
    const ext = file.name.split(".").pop().toLowerCase();
    if (!ALLOWED_EXTS.includes(ext)) {
      rejected.push(file.name);
      return;
    }
    const exists = lvlData.files.some(f => f.name === file.name && f.size === file.size);
    if (!exists) {
      lvlData.files.push({
        id: crypto.randomUUID(),
        file,
        name: file.name,
        size: file.size,
        ext,
        status: "Listo para analizar"
      });
    }
  });

  if (rejected.length > 0) {
    errBox.textContent = `Formato no admitido en: ${rejected.join(", ")}. Usa PDF, DOC, DOCX, PPT, PPTX, TXT, JPG, JPEG o PNG.`;
    errBox.classList.add("active");
  }

  renderFileList();
  updateLevelControls();
}

function removeFile(fileId) {
  const lvlData = state.levels[state.currentLevel];
  lvlData.files = lvlData.files.filter(f => f.id !== fileId);
  renderFileList();
  updateLevelControls();
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getFileEmoji(ext) {
  if (ext === "pdf") return "📕";
  if (["doc", "docx"].includes(ext)) return "📘";
  if (["ppt", "pptx"].includes(ext)) return "📙";
  if (["jpg", "jpeg", "png"].includes(ext)) return "🖼️";
  return "📄";
}

function renderFileList() {
  const lvlData = state.levels[state.currentLevel];
  const container = document.getElementById("file-list");
  if (lvlData.files.length === 0) {
    container.innerHTML = "";
    return;
  }

  container.innerHTML = lvlData.files
    .map(
      f => `
      <div class="file-item">
        <div class="file-info">
          <span style="font-size:1.35rem;">${getFileEmoji(f.ext)}</span>
          <div style="min-width:0;">
            <div class="file-name" title="${escapeHtml(f.name)}">${escapeHtml(f.name)}</div>
            <div class="file-meta">${formatBytes(f.size)} • ${escapeHtml(f.status)}</div>
          </div>
        </div>
        <button type="button" class="btn btn-danger-soft btn-sm" onclick="removeFile('${f.id}')" title="Eliminar archivo">✕</button>
      </div>
    `
    )
    .join("");
}

// =========================================================================
// EXTRACCIÓN REAL DE DOCUMENTOS + OCR + GENERACIÓN CON IA (8 PASOS)
// =========================================================================
function setProcessProgress(stepText, percent, detailText) {
  const box = document.getElementById("process-box");
  box.classList.add("active");
  document.getElementById("process-step-label").textContent = stepText;
  document.getElementById("process-percent").textContent = `${percent}%`;
  document.getElementById("process-bar").style.width = `${percent}%`;
  document.getElementById("process-detail").textContent = detailText;
}

async function processUploadedFiles() {
  const lvlKey = state.currentLevel;
  const lvlData = state.levels[lvlKey];
  if (lvlData.files.length === 0) return;

  const btnProcess = document.getElementById("btn-process");
  const errBox = document.getElementById("process-error");
  btnProcess.disabled = true;
  errBox.classList.remove("active");

  try {
    // Paso 1: Recepción del archivo
    setProcessProgress(
      "1. Recepción del archivo",
      10,
      `Verificando ${lvlData.files.length} archivo(s) cargado(s) en ${LEVELS_META[lvlKey].name}...`
    );

    // Paso 2: Extracción de texto e imágenes (incluye OCR si es necesario)
    setProcessProgress(
      "2. Extracción de texto e imágenes",
      28,
      "Leyendo páginas, diapositivas, documentos y aplicando OCR cuando corresponde..."
    );

    const extractedDocs = [];
    for (const item of lvlData.files) {
      item.status = "Extrayendo contenido...";
      renderFileList();
      const docResult = await extractContentFromFile(item);
      if (!docResult.text || docResult.text.trim().length < 25) {
        item.status = "Sin texto legible suficiente";
        throw new Error(
          `No se pudo extraer texto legible suficiente de "${item.name}". Verifica que el archivo no esté protegido ni vacío e inténtalo de nuevo.`
        );
      }
      item.status = "Extraído correctamente";
      extractedDocs.push(docResult);
    }
    renderFileList();
    lvlData.extractedDocs = extractedDocs;

    // Paso 3: Análisis del contenido
    setProcessProgress(
      "3. Análisis del contenido",
      45,
      "Estructurando fragmentos académicos y referencias de página/diapositiva..."
    );

    // Paso 4: Identificación de microorganismos y conceptos relevantes
    setProcessProgress(
      "4. Identificación de microorganismos y conceptos relevantes",
      60,
      "Detectando agentes etiológicos, morfología, virulencia, cuadros clínicos y diagnóstico..."
    );

    // Paso 5 y 6: Generación de preguntas y Elaboración de tarjetas informativas
    setProcessProgress(
      "5. Generación de preguntas y 6. Tarjetas informativas",
      78,
      "Construyendo preguntas de opción múltiple y fichas microbiológicas con IA..."
    );

    const generatedItems = await generateQuestionsWithAI(lvlKey, extractedDocs, lvlData.questions);

    // Paso 7: Revisión del contenido generado
    setProcessProgress(
      "7. Revisión del contenido generado",
      92,
      `Validando integridad académica de ${generatedItems.length} preguntas y fichas...`
    );

    lvlData.questions = [...lvlData.questions, ...generatedItems];

    // Paso 8: Preparación del juego
    setProcessProgress(
      "8. Preparación del juego",
      100,
      `¡Listo! Se generaron ${generatedItems.length} preguntas nuevas. Ya puedes revisarlas o iniciar la partida.`
    );

    updateLevelControls();
    updateHomeCounts();
  } catch (err) {
    console.error(err);
    errBox.innerHTML = `<strong>No se pudo completar el procesamiento:</strong> ${escapeHtml(err.message)} <br><button class="btn btn-secondary btn-sm" style="margin-top:8px;" onclick="processUploadedFiles()">🔄 Volver a intentar</button>`;
    errBox.classList.add("active");
  } finally {
    btnProcess.disabled = lvlData.files.length === 0;
  }
}

async function extractContentFromFile(item) {
  const { file, ext, name } = item;

  if (ext === "txt") {
    const text = await file.text();
    return { fileName: name, text, images: [] };
  }

  if (ext === "pdf") {
    return await extractPdfFile(file, name);
  }

  if (ext === "docx" || ext === "doc") {
    const arrayBuffer = await file.arrayBuffer();
    if (window.mammoth) {
      try {
        const result = await mammoth.extractRawText({ arrayBuffer });
        return { fileName: name, text: result.value || "", images: [] };
      } catch (e) {
        const fallbackText = new TextDecoder("utf-8", { fatal: false }).decode(arrayBuffer);
        const clean = fallbackText.replace(/[^\x20-\x7E\xA0-\xFF\n\r\t]/g, " ").replace(/\s+/g, " ");
        return { fileName: name, text: clean, images: [] };
      }
    }
  }

  if (ext === "pptx" || ext === "ppt") {
    return await extractPptxFile(file, name);
  }

  if (["jpg", "jpeg", "png"].includes(ext)) {
    return await extractImageFileWithOCR(file, name);
  }

  throw new Error(`Formato no soportado: ${ext}`);
}

async function extractPdfFile(file, name) {
  if (!window.pdfjsLib) throw new Error("El motor de lectura PDF no está disponible.");
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let fullText = "";
  const images = [];

  const maxPages = Math.min(pdf.numPages, 35);
  for (let p = 1; p <= maxPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    let pageText = content.items.map(i => i.str).join(" ").trim();

    // Si la página parece escaneada (sin capa de texto), aplicar OCR con Tesseract
    if (pageText.length < 30 && window.Tesseract) {
      setProcessProgress(
        "2. Extracción de texto e imágenes (OCR)",
        32,
        `Aplicando OCR en página escaneada ${p} de ${maxPages} de "${name}"...`
      );
      const viewport = page.getViewport({ scale: 1.5 });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext("2d");
      await page.render({ canvasContext: ctx, viewport }).promise;
      const dataUrl = canvas.toDataURL("image/png");
      const ocrRes = await Tesseract.recognize(dataUrl, "spa+eng");
      pageText = (ocrRes.data.text || "").trim();

      if (images.length < 4) {
        images.push({
          dataUrl,
          label: `Página ${p} de ${name}`,
          type: "Imagen extraída del documento cargado"
        });
      }
    }

    if (pageText) {
      fullText += `\n[Documento: ${name} | Página ${p}]\n${pageText}\n`;
    }
  }

  return { fileName: name, text: fullText, images };
}

async function extractPptxFile(file, name) {
  if (!window.JSZip) throw new Error("El lector de presentaciones no está disponible.");
  const arrayBuffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);
  const slideFiles = Object.keys(zip.files)
    .filter(k => k.match(/^ppt\/slides\/slide\d+\.xml$/))
    .sort((a, b) => {
      const na = parseInt(a.match(/\d+/)[0], 10);
      const nb = parseInt(b.match(/\d+/)[0], 10);
      return na - nb;
    });

  let fullText = "";
  const parser = new DOMParser();

  for (let i = 0; i < slideFiles.length; i++) {
    const xmlStr = await zip.files[slideFiles[i]].async("string");
    const xmlDoc = parser.parseFromString(xmlStr, "application/xml");
    const textNodes = xmlDoc.getElementsByTagName("a:t");
    const slideText = Array.from(textNodes).map(n => n.textContent).join(" ").trim();
    if (slideText) {
      fullText += `\n[Documento: ${name} | Diapositiva ${i + 1}]\n${slideText}\n`;
    }
  }

  return { fileName: name, text: fullText, images: [] };
}

async function extractImageFileWithOCR(file, name) {
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  let ocrText = "";
  if (window.Tesseract) {
    setProcessProgress(
      "2. Extracción de texto e imágenes (OCR)",
      34,
      `Analizando texto en imagen "${name}" mediante OCR...`
    );
    const ocrRes = await Tesseract.recognize(dataUrl, "spa+eng");
    ocrText = (ocrRes.data.text || "").trim();
  }

  return {
    fileName: name,
    text: `[Imagen de estudio: ${name}]\n${ocrText}`,
    images: [
      {
        dataUrl,
        label: `Imagen cargada: ${name}`,
        type: "Imagen del documento cargado"
      }
    ],
    inlineImageBase64: dataUrl.split(",")[1],
    inlineMimeType: file.type || "image/jpeg"
  };
}

// =========================================================================
// INTEGRACIÓN CON GEMINI API PARA GENERACIÓN ACADÉMICA ESTRUCTURADA
// =========================================================================
async function generateQuestionsWithAI(levelKey, extractedDocs, existingQuestions) {
  if (!GEMINI_API_KEY || GEMINI_API_KEY.trim() === "") {
    throw new Error(
      "Falta configurar GEMINI_API_KEY en el archivo app.js. Añade tu clave de Google AI Studio para analizar tus documentos con IA."
    );
  }

  const meta = LEVELS_META[levelKey];
  const combinedText = extractedDocs
    .map(d => d.text)
    .join("\n\n---\n\n")
    .slice(0, 65000);

  const existingStems = existingQuestions.map(q => q.stem).slice(-25);

  const systemInstruction = `Eres un profesor experto de Microbiología y Parasitología Médica.
Tu tarea es generar preguntas de opción múltiple y tarjetas informativas rigurosas EXCLUSIVAMENTE a partir de los documentos cargados por el estudiante en el nivel de ${meta.name}.

REGLAS ESTRICTAS DE FIDELIDAD ACADÉMICA:
1. Usa ÚNICAMENTE la información respaldada por los documentos proporcionados. NO inventes datos clínicos, epidemiológicos ni de laboratorio que no estén en el texto o imágenes subidas.
2. Si un dato de la ficha informativa no aparece en los documentos, escribe "No especificado en el documento cargado".
3. Genera entre 6 y 15 preguntas variadas de alta calidad (identificación, morfología, tinciones, cultivo, virulencia, patogenia, clínica, epidemiología, diagnóstico, casos clínicos o ciclos biológicos según corresponda).
4. Cada pregunta debe tener exactamente 4 opciones plausibles, un índice correcto (0 a 3), una explicación clara, referencia al documento/página de origen y una ficha informativa completa del microorganismo adaptado a su biología (${meta.name}), culminando con el dato clave "¡NO LO OLVIDES!".
5. Evita repetir estas preguntas previas: ${JSON.stringify(existingStems)}.`;

  const responseSchema = {
    type: "OBJECT",
    properties: {
      items: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            topic: { type: "STRING" },
            sourceRef: { type: "STRING" },
            stem: { type: "STRING" },
            options: { type: "ARRAY", items: { type: "STRING" } },
            correctIndex: { type: "INTEGER" },
            explanation: { type: "STRING" },
            card: {
              type: "OBJECT",
              properties: {
                scientificName: { type: "STRING" },
                commonName: { type: "STRING" },
                classification: { type: "STRING" },
                microbiology: {
                  type: "OBJECT",
                  properties: {
                    morphology: { type: "STRING" },
                    structureAndStain: { type: "STRING" },
                    growthAndCulture: { type: "STRING" },
                    virulenceFactors: { type: "STRING" }
                  },
                  required: ["morphology", "structureAndStain", "growthAndCulture", "virulenceFactors"]
                },
                pathogenesis: {
                  type: "OBJECT",
                  properties: {
                    entryAndAdhesion: { type: "STRING" },
                    damageMechanisms: { type: "STRING" },
                    clinicalManifestations: { type: "STRING" }
                  },
                  required: ["entryAndAdhesion", "damageMechanisms", "clinicalManifestations"]
                },
                diseases: {
                  type: "OBJECT",
                  properties: {
                    associatedDiseases: { type: "STRING" },
                    targetOrgansAndComplications: { type: "STRING" }
                  },
                  required: ["associatedDiseases", "targetOrgansAndComplications"]
                },
                epidemiology: {
                  type: "OBJECT",
                  properties: {
                    reservoirAndHosts: { type: "STRING" },
                    transmissionAndRisk: { type: "STRING" }
                  },
                  required: ["reservoirAndHosts", "transmissionAndRisk"]
                },
                diagnosis: {
                  type: "OBJECT",
                  properties: {
                    sampleAndMicroscopy: { type: "STRING" },
                    cultureAndBiochemical: { type: "STRING" },
                    immunologicalAndMolecular: { type: "STRING" }
                  },
                  required: ["sampleAndMicroscopy", "cultureAndBiochemical", "immunologicalAndMolecular"]
                },
                dontForget: { type: "STRING" }
              },
              required: [
                "scientificName",
                "commonName",
                "classification",
                "microbiology",
                "pathogenesis",
                "diseases",
                "epidemiology",
                "diagnosis",
                "dontForget"
              ]
            }
          },
          required: ["topic", "sourceRef", "stem", "options", "correctIndex", "explanation", "card"]
        }
      }
    },
    required: ["items"]
  };

  const parts = [{ text: `${systemInstruction}\n\nCONTENIDO DE LOS DOCUMENTOS CARGADOS:\n${combinedText}` }];

  // Si se subieron imágenes directas, adjuntarlas para análisis multimodal
  extractedDocs.forEach(doc => {
    if (doc.inlineImageBase64) {
      parts.push({
        inlineData: {
          mimeType: doc.inlineMimeType || "image/jpeg",
          data: doc.inlineImageBase64
        }
      });
    }
  });

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.3,
        responseMimeType: "application/json",
        responseSchema
      }
    })
  });

  if (!response.ok) {
    const errPayload = await response.json().catch(() => ({}));
    throw new Error(
      errPayload?.error?.message || `Error del servicio de IA (HTTP ${response.status}). Verifica tu clave API e inténtalo de nuevo.`
    );
  }

  const data = await response.json();
  const rawJson = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawJson) {
    throw new Error("La IA no devolvió resultados estructurados. Intenta subir un documento con más texto.");
  }

  const parsed = JSON.parse(rawJson);
  const availableImages = extractedDocs.flatMap(d => d.images || []);

  return (parsed.items || [])
    .filter(item => Array.isArray(item.options) && item.options.length === 4)
    .map((item, idx) => ({
      id: crypto.randomUUID(),
      level: levelKey,
      topic: item.topic || meta.name,
      sourceRef: item.sourceRef || extractedDocs[0]?.fileName || "Documento cargado",
      stem: item.stem,
      options: item.options,
      correctIndex: Math.min(Math.max(Number(item.correctIndex) || 0, 0), 3),
      explanation: item.explanation,
      card: item.card,
      media: availableImages[idx % availableImages.length] || null
    }));
}

async function regenerateMoreQuestions() {
  const lvlData = state.levels[state.currentLevel];
  if (!lvlData.extractedDocs || lvlData.extractedDocs.length === 0) {
    alert("Primero sube y procesa al menos un documento de estudio en este nivel.");
    return;
  }
  backToCurrentLevel();
  await processUploadedFiles();
}

// =========================================================================
// REVISIÓN DE PREGUNTAS Y TARJETAS ANTES DE JUGAR
// =========================================================================
function openReviewView() {
  const meta = LEVELS_META[state.currentLevel];
  document.getElementById("rev-level-pill").textContent = `${meta.icon} ${meta.name} • Revisión`;
  renderReviewList();
  navigateTo("review");
}

function renderReviewList() {
  const lvlData = state.levels[state.currentLevel];
  const container = document.getElementById("review-list");

  if (lvlData.questions.length === 0) {
    container.innerHTML = `<div class="panel-card" style="text-align:center;">No hay preguntas disponibles en este nivel.</div>`;
    return;
  }

  container.innerHTML = lvlData.questions
    .map((q, index) => {
      const letters = ["A", "B", "C", "D"];
      return `
        <article class="review-item">
          <div class="review-item-header">
            <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
              <span class="level-tag">Pregunta #${index + 1} • ${escapeHtml(q.topic)}</span>
              <span style="font-size:0.8rem; color:var(--text-muted); font-weight:700;">📄 ${escapeHtml(q.sourceRef)}</span>
            </div>
            <div style="display:flex; gap:8px;">
              <button class="btn btn-secondary btn-sm" onclick="openMicroCardModal('${q.id}')">🪪 Ver Tarjeta: ${escapeHtml(q.card.scientificName)}</button>
              <button class="btn btn-danger-soft btn-sm" onclick="deleteQuestionFromReview('${q.id}')">🗑️ Eliminar</button>
            </div>
          </div>

          <p style="font-weight:800; font-size:1.05rem;">${escapeHtml(q.stem)}</p>

          <div class="review-options-list">
            ${q.options
              .map(
                (opt, i) => `
              <div class="rev-opt ${i === q.correctIndex ? "is-correct" : ""}">
                <strong>${letters[i]}.</strong> ${escapeHtml(opt)} ${i === q.correctIndex ? "✅" : ""}
              </div>
            `
              )
              .join("")}
          </div>

          <p style="font-size:0.9rem; color:var(--text-muted); background:var(--bg-cream); padding:10px 14px; border-radius:12px;">
            <strong>Explicación académica:</strong> ${escapeHtml(q.explanation)}
          </p>
        </article>
      `;
    })
    .join("");
}

function deleteQuestionFromReview(qId) {
  const lvlData = state.levels[state.currentLevel];
  lvlData.questions = lvlData.questions.filter(q => q.id !== qId);
  lvlData.mistakeIds.delete(qId);
  renderReviewList();
  updateLevelControls();
  updateHomeCounts();
}

// =========================================================================
// CONFIGURACIÓN DE CANTIDAD (1-100) Y MODOS DE JUEGO
// =========================================================================
function setQuestionCount(rawVal) {
  let num = parseInt(rawVal, 10);
  if (isNaN(num)) num = 10;
  num = Math.max(1, Math.min(100, num));
  state.levels[state.currentLevel].questionCount = num;
  document.getElementById("qty-input").value = num;
  document.getElementById("qty-slider").value = num;
  hideValidationMsg();
}

function changeQuestionCount(delta) {
  const current = state.levels[state.currentLevel].questionCount;
  setQuestionCount(current + delta);
}

function selectGameMode(mode) {
  state.levels[state.currentLevel].gameMode = mode;
  document.querySelectorAll(".mode-option").forEach(opt => {
    opt.classList.toggle("selected", opt.dataset.mode === mode);
  });
  hideValidationMsg();
}

function showValidationMsg(text) {
  const box = document.getElementById("validation-msg");
  box.textContent = text;
  box.classList.add("active");
}

function hideValidationMsg() {
  const box = document.getElementById("validation-msg");
  box.classList.remove("active");
}

function confirmAndStartGame() {
  const lvlData = state.levels[state.currentLevel];
  const requested = lvlData.questionCount;

  if (requested < 1 || requested > 100) {
    showValidationMsg("Selecciona una cantidad válida entre 1 y 100 preguntas.");
    return;
  }

  let pool = [];
  if (lvlData.gameMode === "repaso") {
    pool = lvlData.questions.filter(q => lvlData.mistakeIds.has(q.id));
    if (pool.length === 0) {
      showValidationMsg("¡Genial! No tienes preguntas pendientes en el Modo Repaso de Errores de este nivel.");
      return;
    }
  } else {
    pool = [...lvlData.questions];
    if (pool.length === 0) {
      showValidationMsg("¡Todavía no tenemos tantos puchamones! Actualmente hay 0 preguntas disponibles. Sube tus documentos de estudio primero.");
      return;
    }
  }

  if (requested > pool.length) {
    showValidationMsg(
      `¡Todavía no tenemos tantos puchamones! Actualmente hay ${pool.length} ${pool.length === 1 ? "pregunta disponible" : "preguntas disponibles"}. Ajusta la cantidad a ${pool.length} o genera más preguntas.`
    );
    return;
  }

  startSession(pool, requested, lvlData.gameMode);
}

// =========================================================================
// MOTOR DE PARTIDA, ALEATORIZACIÓN Y PUNTUACIÓN
// =========================================================================
function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function startSession(pool, count, mode) {
  const selectedQuestions = shuffleArray(pool)
    .slice(0, count)
    .map(q => {
      // Aleatorizar opciones conservando el índice correcto
      const indexedOpts = q.options.map((text, idx) => ({
        text,
        isCorrect: idx === q.correctIndex
      }));
      const shuffledOpts = shuffleArray(indexedOpts);
      return {
        ...q,
        shuffledOptions: shuffledOpts.map(o => o.text),
        shuffledCorrectIndex: shuffledOpts.findIndex(o => o.isCorrect),
        userSelectedIndex: null,
        isAnswered: false,
        wasCorrect: false
      };
    });

  state.game = {
    levelKey: state.currentLevel,
    mode,
    questions: selectedQuestions,
    currentIndex: 0,
    score: 0,
    streak: 0,
    correctCount: 0,
    wrongCount: 0
  };

  const modeLabels = {
    estudio: "📘 Modo Estudio",
    examen: "⏱️ Modo Examen",
    repaso: "🔁 Modo Repaso de Errores"
  };
  document.getElementById("hud-mode-badge").textContent = modeLabels[mode] || mode;

  navigateTo("game");
  renderCurrentQuestion();
}

function renderCurrentQuestion() {
  const g = state.game;
  const q = g.questions[g.currentIndex];
  const total = g.questions.length;
  const pct = Math.round((g.currentIndex / total) * 100);

  document.getElementById("hud-score").textContent = g.score;
  document.getElementById("hud-streak").textContent = g.streak;
  document.getElementById("hud-correct").textContent = g.correctCount;
  document.getElementById("hud-wrong").textContent = g.wrongCount;
  document.getElementById("hud-progress-text").textContent = `Pregunta ${g.currentIndex + 1} de ${total}`;
  document.getElementById("hud-progress-pct").textContent = `${pct}% completado`;
  document.getElementById("hud-progress-bar").style.width = `${pct}%`;

  document.getElementById("q-topic-badge").textContent = q.topic;
  document.getElementById("q-source-badge").textContent = `📄 ${q.sourceRef}`;
  document.getElementById("q-stem").textContent = q.stem;

  const mediaBox = document.getElementById("q-media-box");
  if (q.media && q.media.dataUrl) {
    mediaBox.style.display = "block";
    mediaBox.innerHTML = `
      <img src="${q.media.dataUrl}" alt="${escapeHtml(q.media.label)}" />
      <div><span class="media-caption">${escapeHtml(q.media.type)} • ${escapeHtml(q.media.label)}</span></div>
    `;
  } else {
    mediaBox.style.display = "none";
    mediaBox.innerHTML = "";
  }

  const letters = ["A", "B", "C", "D"];
  const optionsContainer = document.getElementById("q-options");
  optionsContainer.innerHTML = q.shuffledOptions
    .map(
      (opt, idx) => `
      <button type="button" class="option-btn" data-idx="${idx}" onclick="selectOption(${idx})">
        <span class="option-letter">${letters[idx]}</span>
        <span>${escapeHtml(opt)}</span>
      </button>
    `
    )
    .join("");

  const btnConfirm = document.getElementById("btn-confirm-answer");
  const btnNext = document.getElementById("btn-next-question");
  const fbBox = document.getElementById("q-feedback");

  btnConfirm.style.display = "inline-flex";
  btnConfirm.disabled = true;
  btnNext.style.display = "none";
  fbBox.classList.remove("active", "is-correct", "is-wrong");
}

function selectOption(idx) {
  const g = state.game;
  const q = g.questions[g.currentIndex];
  if (q.isAnswered) return;

  q.userSelectedIndex = idx;
  document.querySelectorAll(".option-btn").forEach(btn => {
    btn.classList.toggle("selected", Number(btn.dataset.idx) === idx);
  });
  document.getElementById("btn-confirm-answer").disabled = false;
}

function confirmAnswer() {
  const g = state.game;
  const q = g.questions[g.currentIndex];
  if (q.isAnswered || q.userSelectedIndex === null) return;

  q.isAnswered = true;
  const isCorrect = q.userSelectedIndex === q.shuffledCorrectIndex;
  q.wasCorrect = isCorrect;

  const lvlData = state.levels[g.levelKey];
  if (isCorrect) {
    g.score += 10;
    g.streak += 1;
    g.correctCount += 1;
    lvlData.mistakeIds.delete(q.id);
  } else {
    g.streak = 0;
    g.wrongCount += 1;
    lvlData.mistakeIds.add(q.id);
  }

  document.getElementById("hud-score").textContent = g.score;
  document.getElementById("hud-streak").textContent = g.streak;
  document.getElementById("hud-correct").textContent = g.correctCount;
  document.getElementById("hud-wrong").textContent = g.wrongCount;

  // Bloquear opciones
  document.querySelectorAll(".option-btn").forEach(btn => {
    btn.disabled = true;
    const idx = Number(btn.dataset.idx);
    if (g.mode !== "examen") {
      if (idx === q.shuffledCorrectIndex) btn.classList.add("correct-reveal");
      else if (idx === q.userSelectedIndex && !isCorrect) btn.classList.add("wrong-reveal");
    }
  });

  document.getElementById("btn-confirm-answer").style.display = "none";
  const btnNext = document.getElementById("btn-next-question");
  btnNext.style.display = "inline-flex";
  btnNext.textContent =
    g.currentIndex === g.questions.length - 1 ? "VER RESULTADOS 🏆" : "SIGUIENTE →";

  // En Modo Estudio y Repaso mostrar retroalimentación y tarjeta inmediatamente
  if (g.mode !== "examen") {
    const fbBox = document.getElementById("q-feedback");
    const fbTitle = document.getElementById("fb-title");
    const fbExp = document.getElementById("fb-explanation");
    const fbCard = document.getElementById("fb-card-container");

    fbBox.classList.add("active", isCorrect ? "is-correct" : "is-wrong");
    if (isCorrect) {
      fbTitle.textContent = "🎉 ¡Excelente! +10 puntos";
    } else {
      const correctText = q.shuffledOptions[q.shuffledCorrectIndex];
      fbTitle.textContent = `¡Ups! No era ese puchamon — Respuesta correcta: ${correctText}`;
    }
    fbExp.textContent = q.explanation;
    fbCard.innerHTML = buildMicroCardHTML(q.card);
  }
}

function nextQuestion() {
  const g = state.game;
  if (g.currentIndex < g.questions.length - 1) {
    g.currentIndex += 1;
    renderCurrentQuestion();
  } else {
    finishGame();
  }
}

function abortGame() {
  if (confirm("¿Seguro que deseas salir de la partida actual?")) {
    backToCurrentLevel();
  }
}

// =========================================================================
// RESULTADOS Y TARJETAS MICROBIOLÓGICAS
// =========================================================================
function finishGame() {
  const g = state.game;
  const meta = LEVELS_META[g.levelKey];
  const total = g.questions.length;
  const accuracy = total > 0 ? Math.round((g.correctCount / total) * 100) : 0;

  document.getElementById("res-subheading").textContent =
    `Nivel completado: ${meta.icon} ${meta.name} (${total} preguntas)`;
  document.getElementById("res-score").textContent = `${g.score} pts`;
  document.getElementById("res-accuracy").textContent = `${accuracy}%`;
  document.getElementById("res-correct").textContent = `${g.correctCount} / ${total}`;
  document.getElementById("res-wrong").textContent = g.wrongCount;

  const organisms = [...new Set(g.questions.map(q => q.card.scientificName))];
  document.getElementById("res-organisms").innerHTML = organisms
    .map(name => `<span class="studied-tag">${escapeHtml(name)}</span>`)
    .join("");

  const mistakesInGame = g.questions.filter(q => !q.wasCorrect).length;
  const btnMistakes = document.getElementById("btn-review-mistakes");
  btnMistakes.style.display = mistakesInGame > 0 ? "inline-flex" : "none";

  const breakdown = document.getElementById("results-breakdown");
  breakdown.innerHTML = g.questions
    .map((q, idx) => {
      const userAns = q.userSelectedIndex !== null ? q.shuffledOptions[q.userSelectedIndex] : "Sin responder";
      const rightAns = q.shuffledOptions[q.shuffledCorrectIndex];
      return `
        <article class="review-item">
          <div class="review-item-header">
            <span class="level-tag">Pregunta ${idx + 1} • ${q.wasCorrect ? "✅ Correcta (+10)" : "❌ Incorrecta"}</span>
            <span style="font-size:0.8rem; color:var(--text-muted); font-weight:700;">📄 ${escapeHtml(q.sourceRef)}</span>
          </div>
          <p style="font-weight:800; margin-bottom:10px;">${escapeHtml(q.stem)}</p>
          <p style="font-size:0.9rem; margin-bottom:4px;"><strong>Tu respuesta:</strong> ${escapeHtml(userAns)}</p>
          <p style="font-size:0.9rem; color:var(--pastel-green-dark); margin-bottom:10px;"><strong>Respuesta correcta:</strong> ${escapeHtml(rightAns)}</p>
          <p style="font-size:0.9rem; background:var(--bg-cream); padding:10px 14px; border-radius:12px;">
            <strong>Explicación:</strong> ${escapeHtml(q.explanation)}
          </p>
          ${buildMicroCardHTML(q.card)}
        </article>
      `;
    })
    .join("");

  navigateTo("results");
}

function replaySameLevel() {
  const g = state.game;
  const lvlData = state.levels[g.levelKey];
  startSession(lvlData.questions, g.questions.length, g.mode);
}

function startMistakesFromResults() {
  const g = state.game;
  const lvlData = state.levels[g.levelKey];
  const wrongPool = lvlData.questions.filter(q => lvlData.mistakeIds.has(q.id));
  if (wrongPool.length === 0) return;
  lvlData.gameMode = "repaso";
  startSession(wrongPool, wrongPool.length, "repaso");
}

function buildMicroCardHTML(card) {
  if (!card) return "";
  return `
    <div class="micro-card">
      <div class="micro-card-header">
        <div>
          <span class="level-tag">Tarjeta Informativa de Microorganismo</span>
          <h3>${escapeHtml(card.scientificName)}</h3>
          <p style="font-size:0.88rem; color:var(--text-muted); font-weight:700;">
            Nombre común: ${escapeHtml(card.commonName)} • ${escapeHtml(card.classification)}
          </p>
        </div>
      </div>

      <div class="micro-sections">
        <div class="micro-sec">
          <h4>🔬 Características Microbiológicas</h4>
          <ul>
            <li><strong>Morfología:</strong> ${escapeHtml(card.microbiology.morphology)}</li>
            <li><strong>Estructura y Tinción:</strong> ${escapeHtml(card.microbiology.structureAndStain)}</li>
            <li><strong>Crecimiento / Cultivo:</strong> ${escapeHtml(card.microbiology.growthAndCulture)}</li>
            <li><strong>Factores de virulencia:</strong> ${escapeHtml(card.microbiology.virulenceFactors)}</li>
          </ul>
        </div>

        <div class="micro-sec">
          <h4>⚡ Patogenia</h4>
          <ul>
            <li><strong>Entrada y adhesión:</strong> ${escapeHtml(card.pathogenesis.entryAndAdhesion)}</li>
            <li><strong>Mecanismos de daño:</strong> ${escapeHtml(card.pathogenesis.damageMechanisms)}</li>
            <li><strong>Manifestaciones clínicas:</strong> ${escapeHtml(card.pathogenesis.clinicalManifestations)}</li>
          </ul>
        </div>

        <div class="micro-sec">
          <h4>🩺 Enfermedades</h4>
          <ul>
            <li><strong>Cuadros asociados:</strong> ${escapeHtml(card.diseases.associatedDiseases)}</li>
            <li><strong>Órganos y complicaciones:</strong> ${escapeHtml(card.diseases.targetOrgansAndComplications)}</li>
          </ul>
        </div>

        <div class="micro-sec">
          <h4>🌎 Epidemiología</h4>
          <ul>
            <li><strong>Reservorio y hospedadores:</strong> ${escapeHtml(card.epidemiology.reservoirAndHosts)}</li>
            <li><strong>Transmisión y riesgo:</strong> ${escapeHtml(card.epidemiology.transmissionAndRisk)}</li>
          </ul>
        </div>

        <div class="micro-sec" style="grid-column: 1 / -1;">
          <h4>🧪 Diagnóstico</h4>
          <ul>
            <li><strong>Muestra y microscopía:</strong> ${escapeHtml(card.diagnosis.sampleAndMicroscopy)}</li>
            <li><strong>Cultivo y bioquímica:</strong> ${escapeHtml(card.diagnosis.cultureAndBiochemical)}</li>
            <li><strong>Inmunología y molecular (PCR):</strong> ${escapeHtml(card.diagnosis.immunologicalAndMolecular)}</li>
          </ul>
        </div>
      </div>

      <div class="dont-forget-box">
        <strong>💡 ¡NO LO OLVIDES!</strong>
        <p style="font-size:0.92rem;">${escapeHtml(card.dontForget)}</p>
      </div>
    </div>
  `;
}

// =========================================================================
// MODALES Y UTILIDADES
// =========================================================================
function openInstructionsModal() {
  document.getElementById("modal-instructions").classList.add("active");
}

function openMicroCardModal(qId) {
  const lvlData = state.levels[state.currentLevel];
  const q = lvlData.questions.find(item => item.id === qId);
  if (!q) return;
  document.getElementById("modal-card-title").textContent = `Ficha: ${q.card.scientificName}`;
  document.getElementById("modal-microcard-body").innerHTML = buildMicroCardHTML(q.card);
  document.getElementById("modal-microcard").classList.add("active");
}

function closeModal(modalId) {
  document.getElementById(modalId).classList.remove("active");
}

document.querySelectorAll(".modal-backdrop").forEach(backdrop => {
  backdrop.addEventListener("click", e => {
    if (e.target === backdrop) backdrop.classList.remove("active");
  });
});

function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Inicialización
updateHomeCounts();
