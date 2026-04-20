const fs = await import("node:fs/promises");
const path = await import("node:path");
const { fileURLToPath } = await import("node:url");
const { Presentation, PresentationFile } = await import("@oai/artifact-tool");

const W = 1280;
const H = 720;
const DECK_ID = "airbnb-pricing-final";

const filePath = fileURLToPath(import.meta.url);
const BUILD_DIR = path.dirname(filePath);
const ROOT = path.resolve(BUILD_DIR, "..");
const OUT_DIR = path.join(ROOT, "deliverables");
const PPTX_PATH = path.join(OUT_DIR, "Airbnb_Pricing_Analysis_Final.pptx");
const SCRATCH_DIR = path.join(ROOT, "tmp", "slides", DECK_ID);
const PREVIEW_DIR = path.join(SCRATCH_DIR, "preview");
const SUMMARY_PATH = path.join(ROOT, "analysis", "summary.json");
const FIG_DIR = path.join(ROOT, "analysis", "figures");

const NAVY = "#16324F";
const BLUE = "#2F6FED";
const TEAL = "#1F8A9E";
const ORANGE = "#F26B3A";
const GOLD = "#E0A82E";
const PAPER = "#F7F5F1";
const WHITE = "#FFFFFF";
const INK = "#15202B";
const SLATE = "#5D6875";
const CLOUD = "#E7ECF2";
const TRANSPARENT = "#00000000";

const TITLE_FACE = "Caladea";
const BODY_FACE = "Lato";
const MONO_FACE = "Aptos Mono";

const SOURCES = {
  kaggle: "Kaggle: NYC Airbnb Open Data (AB_NYC_2019) — https://www.kaggle.com/datasets/dgomonov/new-york-city-airbnb-open-data",
  inside_airbnb: "Inside Airbnb: New York City listing data context — https://insideairbnb.com/get-the-data/",
  mdpi_reviews: "Almeida, Nunes, and Machado (2025), How Do Reviews Impact Airbnb's Prices? A Hedonic Approach — https://www.mdpi.com/2673-5768/6/4/181",
  location_study: "Tang and Sangani (2019), Location, location and professionalization: a multilevel hedonic analysis of Airbnb listing prices and revenue — https://www.tandfonline.com/doi/full/10.1080/21681376.2019.1592699",
  ai_neighborhoods: "Uppsala University (2026), Airbnb prices can partly be explained by AI-generated neighbourhood descriptions — https://www.uu.se/en/department/housing-and-urban-research/news/archive/2026-02-11-airbnb-prices-can-partly-be-explained-by-ai-generated-neighbourhood-descriptions",
  local_analysis: "Local analysis outputs generated from scripts/analyze_airbnb.py in this workspace.",
};

function fmtNumber(value) {
  return Number(value).toLocaleString("en-US");
}

function fmtDollar(value, digits = 0) {
  return `$${Number(value).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

function fmtPct(value, digits = 1) {
  return `${Number(value).toFixed(digits)}%`;
}

async function ensureDirs() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.mkdir(PREVIEW_DIR, { recursive: true });
}

async function readImageBlob(imagePath) {
  const bytes = await fs.readFile(imagePath);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

function lineConfig(fill = TRANSPARENT, width = 0) {
  return { style: "solid", fill, width };
}

function addShape(slide, geometry, left, top, width, height, fill = TRANSPARENT, line = TRANSPARENT, lineWidth = 0) {
  return slide.shapes.add({
    geometry,
    position: { left, top, width, height },
    fill,
    line: lineConfig(line, lineWidth),
  });
}

function normalizeText(text) {
  if (Array.isArray(text)) return text.join("\n");
  return String(text ?? "");
}

function textLineCount(text) {
  const value = normalizeText(text);
  return value.trim() ? Math.max(1, value.split(/\n/).length) : 0;
}

function requiredTextHeight(text, fontSize, lineHeight = 1.16, minHeight = 8) {
  const lines = textLineCount(text);
  if (!lines) return minHeight;
  return Math.max(minHeight, lines * fontSize * lineHeight);
}

function assertTextFits(text, boxHeight, fontSize, role = "text") {
  const required = requiredTextHeight(text, fontSize);
  const tolerance = Math.max(2, fontSize * 0.08);
  if (normalizeText(text).trim() && boxHeight + tolerance < required) {
    throw new Error(
      `${role} text box too short: height=${boxHeight.toFixed(1)}, required>=${required.toFixed(1)}, fontSize=${fontSize}`,
    );
  }
}

function wrapText(text, widthChars) {
  const words = normalizeText(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > widthChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.join("\n");
}

function addText(
  slide,
  text,
  left,
  top,
  width,
  height,
  {
    size = 20,
    color = INK,
    bold = false,
    face = BODY_FACE,
    align = "left",
    valign = "top",
    fill = TRANSPARENT,
    line = TRANSPARENT,
    lineWidth = 0,
    autoFit = null,
    role = "text",
    checkFit = true,
  } = {},
) {
  if (checkFit) assertTextFits(text, height, size, role);
  const shape = addShape(slide, "rect", left, top, width, height, fill, line, lineWidth);
  shape.text = normalizeText(text);
  shape.text.fontSize = size;
  shape.text.color = color;
  shape.text.bold = Boolean(bold);
  shape.text.alignment = align;
  shape.text.verticalAlignment = valign;
  shape.text.typeface = face;
  shape.text.insets = { left: 0, right: 0, top: 0, bottom: 0 };
  if (autoFit) shape.text.autoFit = autoFit;
  return shape;
}

async function addImage(slide, imagePath, left, top, width, height, fit = "contain", geometry = null) {
  const image = slide.images.add({
    blob: await readImageBlob(imagePath),
    fit,
    alt: path.basename(imagePath),
    ...(geometry ? { geometry } : {}),
  });
  image.position = { left, top, width, height };
  return image;
}

function addChrome(slide, index, title, total) {
  addText(slide, title.toUpperCase(), 64, 28, 500, 24, {
    size: 12,
    color: ORANGE,
    bold: true,
    face: MONO_FACE,
    checkFit: false,
  });
  addText(slide, `${String(index).padStart(2, "0")} / ${String(total).padStart(2, "0")}`, 1076, 28, 140, 24, {
    size: 12,
    color: SLATE,
    bold: true,
    face: MONO_FACE,
    align: "right",
    checkFit: false,
  });
  addShape(slide, "rect", 64, 58, 1152, 2, CLOUD, TRANSPARENT, 0);
}

function addTitle(slide, title, subtitle = null, left = 64, top = 84, width = 740) {
  addText(slide, title, left, top, width, 108, {
    size: 34,
    color: INK,
    bold: true,
    face: TITLE_FACE,
  });
  if (subtitle) {
    addText(slide, subtitle, left, top + 108, Math.min(width, 820), 54, {
      size: 18,
      color: SLATE,
      face: BODY_FACE,
    });
  }
}

function addPill(slide, text, left, top, width, fill, color = WHITE) {
  addShape(slide, "roundRect", left, top, width, 34, fill, TRANSPARENT, 0);
  addText(slide, text, left + 14, top + 7, width - 28, 20, {
    size: 12,
    color,
    bold: true,
    face: MONO_FACE,
    align: "center",
    checkFit: false,
  });
}

function addMetricCard(slide, value, label, note, left, top, width, accent = BLUE) {
  addShape(slide, "roundRect", left, top, width, 122, WHITE, CLOUD, 1.2);
  addShape(slide, "rect", left, top, width, 8, accent, TRANSPARENT, 0);
  addText(slide, value, left + 22, top + 22, width - 44, 42, {
    size: 28,
    color: INK,
    bold: true,
    face: TITLE_FACE,
  });
  addText(slide, label, left + 22, top + 68, width - 44, 24, {
    size: 15,
    color: SLATE,
    face: BODY_FACE,
    checkFit: false,
  });
  if (note) {
    addText(slide, note, left + 22, top + 96, width - 44, 18, {
      size: 10,
      color: SLATE,
      face: BODY_FACE,
      checkFit: false,
    });
  }
}

function addCard(slide, heading, body, left, top, width, height, accent = ORANGE) {
  const bodySize = height < 150 ? 14 : height < 190 ? 15 : 16;
  addShape(slide, "roundRect", left, top, width, height, WHITE, CLOUD, 1.2);
  addShape(slide, "rect", left, top, 8, height, accent, TRANSPARENT, 0);
  addText(slide, heading, left + 24, top + 20, width - 44, 26, {
    size: 15,
    color: NAVY,
    bold: true,
    face: MONO_FACE,
    checkFit: false,
  });
  addText(slide, wrapText(body, Math.max(28, Math.floor(width / 11))), left + 24, top + 58, width - 42, height - 78, {
    size: bodySize,
    color: INK,
    face: BODY_FACE,
    role: "card body",
  });
}

function addBulletPanel(slide, heading, bullets, left, top, width, height, accent = NAVY) {
  const bulletSize = height < 160 ? 15 : 18;
  addShape(slide, "roundRect", left, top, width, height, WHITE, CLOUD, 1.2);
  addShape(slide, "rect", left, top, width, 8, accent, TRANSPARENT, 0);
  addText(slide, heading, left + 24, top + 20, width - 48, 26, {
    size: 15,
    color: accent,
    bold: true,
    face: MONO_FACE,
    checkFit: false,
  });
  const lines = bullets.map((bullet) => `• ${bullet}`).join("\n");
  addText(slide, lines, left + 24, top + 58, width - 48, height - 74, {
    size: bulletSize,
    color: INK,
    face: BODY_FACE,
  });
}

function addStageBox(slide, title, body, left, top, width, accent = BLUE, height = 126) {
  addShape(slide, "roundRect", left, top, width, height, WHITE, CLOUD, 1.2);
  addShape(slide, "rect", left, top, width, 8, accent, TRANSPARENT, 0);
  addText(slide, title, left + 18, top + 18, width - 36, 22, {
    size: 13,
    color: accent,
    bold: true,
    face: MONO_FACE,
    checkFit: false,
  });
  addText(slide, wrapText(body, Math.max(20, Math.floor(width / 10))), left + 18, top + 46, width - 36, height - 60, {
    size: 15,
    color: INK,
    face: BODY_FACE,
  });
}

function addArrow(slide, left, top, width) {
  addShape(slide, "rightArrow", left, top, width, 18, BLUE, TRANSPARENT, 0);
}

function addNote(slide, note, sourceKeys = []) {
  const sourceText = sourceKeys.map((key) => `- ${SOURCES[key] || key}`).join("\n");
  slide.speakerNotes.setText(`${note}\n\n[Sources]\n${sourceText}`);
}

function derive(summary) {
  const borough = Object.fromEntries(
    summary.borough_summary.map((item) => [item.neighbourhood_group, item]),
  );
  const roomType = Object.fromEntries(
    summary.room_type_summary.map((item) => [item.room_type, item]),
  );
  const cleanRows = summary.clean_dataset.rows;
  const manhattanBrooklynShare =
    ((borough.Manhattan.listings + borough.Brooklyn.listings) / cleanRows) * 100;
  return {
    borough,
    roomType,
    cleanRows,
    manhattanBrooklynShare,
    missingReviewPct: summary.missing_values.find((item) => item.feature === "reviews_per_month").missing_pct,
    removedPct: (summary.clean_dataset.removed_total / summary.raw_dataset.rows) * 100,
    linearModel: summary.model_performance.find((item) => item.model === "Ridge Regression"),
    randomForest: summary.model_performance.find((item) => item.model === "Random Forest"),
    bestModel: summary.best_model,
  };
}

async function slide1(presentation, summary, d, total) {
  const slide = presentation.slides.add();
  slide.background.fill = NAVY;
  await addImage(slide, path.join(FIG_DIR, "price_map.png"), 0, 0, W, H, "cover");
  addShape(slide, "rect", 0, 0, W, H, "#13293DBF", TRANSPARENT, 0);
  addText(slide, "COMM 4522 FINAL PRESENTATION", 70, 56, 340, 20, {
    size: 12,
    color: "#FAD9CC",
    bold: true,
    face: MONO_FACE,
    checkFit: false,
  });
  addText(slide, "Airbnb Pricing Analysis", 70, 104, 560, 94, {
    size: 42,
    color: WHITE,
    bold: true,
    face: TITLE_FACE,
  });
  addText(slide, "What drives nightly prices in New York City listings, and how can hosts use those signals to price more intelligently?", 72, 206, 620, 70, {
    size: 20,
    color: "#EEF3F8",
    face: BODY_FACE,
  });
  addText(slide, "Prepared for Professor Reza Mousavi\nAdam Bataineh, Adrian Weakley, and Allen Nelson", 72, 292, 420, 52, {
    size: 16,
    color: "#DCE5EE",
    face: BODY_FACE,
  });
  addShape(slide, "roundRect", 72, 388, 530, 176, "#FFFFFFE8", TRANSPARENT, 0);
  addText(slide, "Key Result", 98, 414, 160, 20, {
    size: 12,
    color: ORANGE,
    bold: true,
    face: MONO_FACE,
    checkFit: false,
  });
  addText(slide, `Using structured listing metadata alone, the best model achieved ${fmtDollar(d.bestModel.mae_usd, 2)} MAE and explained ${fmtPct(d.bestModel.r2_log_price * 100, 1)} of log-price variance.`, 98, 444, 470, 58, {
    size: 20,
    color: INK,
    bold: true,
    face: TITLE_FACE,
  });
  addPill(slide, `${fmtNumber(summary.raw_dataset.rows)} listings`, 98, 520, 134, BLUE);
  addPill(slide, `${summary.raw_dataset.columns} variables`, 242, 520, 126, TEAL);
  addPill(slide, "Tabular data only", 378, 520, 154, ORANGE);
  addText(slide, "No listing photos, free-text reviews, or images were used in the model.", 98, 564, 360, 18, {
    size: 10,
    color: SLATE,
    face: BODY_FACE,
    checkFit: false,
  });
  addText(slide, "NYC Airbnb Open Data (2019)", 70, 676, 220, 18, {
    size: 10,
    color: "#DCE5EE",
    face: BODY_FACE,
    checkFit: false,
  });
  addText(slide, `01 / ${String(total).padStart(2, "0")}`, 1120, 676, 90, 18, {
    size: 10,
    color: "#DCE5EE",
    face: MONO_FACE,
    align: "right",
    checkFit: false,
  });
  addNote(
    slide,
    "Introduce the problem, the scope of the analysis, and the headline result early so the audience knows where the presentation is going.",
    ["kaggle", "inside_airbnb", "local_analysis"],
  );
}

async function slide2(presentation, summary, d, total) {
  const slide = presentation.slides.add();
  slide.background.fill = PAPER;
  addChrome(slide, 2, "Executive Summary", total);
  addTitle(
    slide,
    "Executive Summary",
    "Three conclusions frame the rest of the presentation.",
  );
  addCard(
    slide,
    "Market heterogeneity is large",
    `Median price ranges from ${fmtDollar(d.borough.Manhattan.median_price)} in Manhattan to ${fmtDollar(d.borough.Bronx.median_price)} in the Bronx, and entire homes command far higher prices than private rooms.`,
    74,
    240,
    360,
    192,
    BLUE,
  );
  addCard(
    slide,
    "Tree models materially improve accuracy",
    `Gradient boosting reduced average pricing error to ${fmtDollar(d.bestModel.mae_usd, 2)} per night and outperformed the linear baseline by about ${fmtDollar(d.linearModel.mae_usd - d.bestModel.mae_usd, 2)} MAE.`,
    460,
    240,
    360,
    192,
    TEAL,
  );
  addCard(
    slide,
    "Actionability comes from segmentation",
    "Room type and micro-location dominate pricing power, which means hosts should benchmark against truly comparable listings rather than borough-wide averages.",
    846,
    240,
    360,
    192,
    ORANGE,
  );
  addBulletPanel(
    slide,
    "Roadmap",
    [
      "Define the business problem and success criteria.",
      "Deepen the data profile and clarify modality.",
      "Show descriptive patterns, compare models, and translate findings into recommendations.",
    ],
    74,
    470,
    1132,
    172,
    NAVY,
  );
  addNote(slide, "Use this slide as the verbal roadmap and to set up the logic of the deck.", ["local_analysis"]);
}

async function slide3(presentation, summary, d, total) {
  const slide = presentation.slides.add();
  slide.background.fill = PAPER;
  addChrome(slide, 3, "Business Problem", total);
  addTitle(
    slide,
    "Hosts face a pricing problem, not just a data problem",
    "NYC inventory is dense, diverse, and locally segmented, so simple heuristics can leave revenue on the table.",
  );
  addBulletPanel(
    slide,
    "Why the problem matters",
    [
      `The cleaned dataset still contains ${fmtNumber(d.cleanRows)} active-like listings, so hosts compete in a crowded market.`,
      `About ${fmtPct(d.manhattanBrooklynShare, 1)} of those listings are concentrated in Manhattan and Brooklyn, where local competition is intense.`,
      "Overpricing risks vacancy, while underpricing sacrifices revenue even when demand is strong.",
    ],
    74,
    240,
    620,
    256,
    NAVY,
  );
  addCard(
    slide,
    "Why rules of thumb break down",
    `A single borough average hides meaningful variation. Even before modeling, Manhattan's median nightly price (${fmtDollar(d.borough.Manhattan.median_price)}) is more than 2x the Bronx median (${fmtDollar(d.borough.Bronx.median_price)}).`,
    726,
    240,
    480,
    148,
    ORANGE,
  );
  addCard(
    slide,
    "Why analytics helps",
    "A pricing model can synthesize room type, location, availability, and minimum-stay policy into a more defensible nightly-price benchmark.",
    726,
    406,
    480,
    148,
    BLUE,
  );
  addMetricCard(slide, fmtNumber(summary.raw_dataset.rows), "Raw listings observed", "NYC Airbnb Open Data", 74, 528, 182, BLUE);
  addMetricCard(slide, fmtDollar(d.borough.Manhattan.median_price), "Manhattan median", "Cleaned sample", 276, 528, 182, TEAL);
  addMetricCard(slide, fmtDollar(d.roomType["Entire home/apt"].median_price), "Entire home median", "Cleaned sample", 478, 528, 182, ORANGE);
  addMetricCard(slide, fmtPct(d.manhattanBrooklynShare, 1), "Listings in Manhattan + Brooklyn", "Cleaned sample", 680, 528, 250, NAVY);
  addNote(slide, "Frame the analysis around host decision-making and revenue implications.", ["kaggle", "inside_airbnb", "local_analysis"]);
}

async function slide4(presentation, summary, d, total) {
  const slide = presentation.slides.add();
  slide.background.fill = PAPER;
  addChrome(slide, 4, "Goals and Success Criteria", total);
  addTitle(
    slide,
    "What the project set out to do",
    "The goal was not just prediction accuracy; it was a pricing framework that a host or property manager could actually use.",
  );
  addCard(slide, "Explain price drivers", "Identify which listing characteristics most strongly influence nightly price.", 74, 236, 258, 166, BLUE);
  addCard(slide, "Compare submarkets", "Measure how pricing differs across boroughs and room types before modeling begins.", 356, 236, 258, 166, TEAL);
  addCard(slide, "Build a predictive benchmark", "Train multiple regression models and compare error against a simpler linear baseline.", 638, 236, 258, 166, ORANGE);
  addCard(slide, "Turn results into action", "Translate the model findings into a pricing playbook with clear managerial implications.", 920, 236, 286, 166, GOLD);
  addBulletPanel(
    slide,
    "Success criteria used in the final presentation",
    [
      `Beat the linear benchmark (${fmtDollar(d.linearModel.mae_usd, 2)} MAE) with a stronger model.`,
      "Show that the price drivers align with business intuition and prior Airbnb pricing research.",
      "Make the dataset limitations explicit so the recommendation remains credible.",
    ],
    74,
    440,
    808,
    190,
    NAVY,
  );
  addMetricCard(slide, fmtDollar(d.bestModel.mae_usd, 2), "Best-model MAE", "Gradient boosting", 912, 452, 294, TEAL);
  addMetricCard(slide, fmtPct(d.bestModel.r2_log_price * 100, 1), "Explained log-price variance", "R² on log(price)", 912, 586, 294, ORANGE);
  addNote(slide, "Use the slide to show that the project goals were business-facing from the start.", ["local_analysis"]);
}

async function slide5(presentation, summary, d, total) {
  const slide = presentation.slides.add();
  slide.background.fill = PAPER;
  addChrome(slide, 5, "Data Profile", total);
  addTitle(
    slide,
    "Data profile: scale, modality, and cleaning choices",
    "This directly addresses the Phase 1 feedback by clarifying what the dataset contains and how it was prepared.",
  );
  addBulletPanel(
    slide,
    "Dataset profile",
    [
      `${fmtNumber(summary.raw_dataset.rows)} listings and ${summary.raw_dataset.columns} columns from the NYC Airbnb Open Data dataset.`,
      `Target variable: nightly price. Predictors include room type, location, reviews, availability, and minimum nights.`,
      "Modality: structured tabular listing metadata only. The final model does not use listing images, listing text, or review text.",
      `Missing values are concentrated in review recency fields; reviews_per_month and last_review are each missing in ${fmtPct(d.missingReviewPct, 2)} of rows.`,
    ],
    74,
    234,
    620,
    280,
    NAVY,
  );
  addMetricCard(slide, fmtNumber(summary.raw_dataset.rows), "Raw rows", "Before cleaning", 74, 540, 152, BLUE);
  addMetricCard(slide, fmtNumber(summary.clean_dataset.rows), "Model rows", "After cleaning", 244, 540, 152, TEAL);
  addMetricCard(slide, fmtDollar(summary.raw_dataset.price_quantiles["0.5"]), "Median raw price", "Raw dataset", 414, 540, 152, ORANGE);
  addMetricCard(slide, fmtPct(d.removedPct, 2), "Rows removed", "Zero price / outliers / long stays", 584, 540, 180, GOLD);
  addShape(slide, "roundRect", 728, 236, 478, 394, WHITE, CLOUD, 1.2);
  await addImage(slide, path.join(FIG_DIR, "missing_values.png"), 746, 252, 440, 220, "contain");
  addBulletPanel(
    slide,
    "Cleaning decisions",
    [
      `${fmtNumber(summary.clean_dataset.removed_total)} listings removed (${fmtPct(d.removedPct, 2)}) for zero/nonpositive price, prices above ${fmtDollar(summary.clean_dataset.price_cap)}, or minimum stays above ${summary.clean_dataset.minimum_nights_cap} nights.`,
      "reviews_per_month missing values were imputed as zero because missingness reflects listings with no review activity rather than missing numeric measurement.",
      "This keeps the analysis focused on typical short-stay inventory instead of rare luxury or long-term cases.",
    ],
    746,
    486,
    440,
    126,
    ORANGE,
  );
  addNote(slide, "Emphasize the modality clearly here, since that was one of the professor's explicit questions.", ["kaggle", "inside_airbnb", "local_analysis"]);
}

async function slide6(presentation, summary, d, total) {
  const slide = presentation.slides.add();
  slide.background.fill = PAPER;
  addChrome(slide, 6, "Exploratory Findings", total);
  addTitle(
    slide,
    "Exploratory patterns already point to segmentation",
    "Before any machine learning, borough and room type explain a large share of visible pricing differences.",
  );
  addShape(slide, "roundRect", 74, 218, 548, 322, WHITE, CLOUD, 1.2);
  addShape(slide, "roundRect", 658, 218, 548, 322, WHITE, CLOUD, 1.2);
  await addImage(slide, path.join(FIG_DIR, "borough_median_price.png"), 92, 234, 512, 286, "contain");
  await addImage(slide, path.join(FIG_DIR, "room_type_median_price.png"), 676, 234, 512, 286, "contain");
  addCard(
    slide,
    "Location insight",
    `Manhattan's median nightly price is ${fmtDollar(d.borough.Manhattan.median_price)}, versus ${fmtDollar(d.borough.Brooklyn.median_price)} in Brooklyn and ${fmtDollar(d.borough.Bronx.median_price)} in the Bronx.`,
    74,
    556,
    548,
    120,
    BLUE,
  );
  addCard(
    slide,
    "Product-format insight",
    `Entire homes have a median price of ${fmtDollar(d.roomType["Entire home/apt"].median_price)}, while private rooms are ${fmtDollar(d.roomType["Private room"].median_price)} and shared rooms are ${fmtDollar(d.roomType["Shared room"].median_price)}.`,
    658,
    556,
    548,
    120,
    ORANGE,
  );
  addNote(slide, "Use these charts to motivate why room type and geography should be central to the final model.", ["local_analysis"]);
}

async function slide7(presentation, summary, d, total) {
  const slide = presentation.slides.add();
  slide.background.fill = PAPER;
  addChrome(slide, 7, "Methods", total);
  addTitle(
    slide,
    "Modeling pipeline",
    "The workflow combines business-oriented cleaning decisions with a straightforward model comparison framework.",
  );
  addStageBox(slide, "1. Filter and clean", "Remove zero-price listings, cap nightly price at $1,000, cap minimum stay at 30 nights, and impute review activity gaps.", 84, 228, 520, NAVY, 126);
  addStageBox(slide, "2. Select features", "Use room type, borough, latitude, longitude, availability, reviews, minimum nights, and host listing count.", 672, 228, 520, BLUE, 126);
  addStageBox(slide, "3. Holdout split", "Train/test split at 80/20 with a fixed random state for reproducibility.", 84, 376, 520, TEAL, 108);
  addStageBox(slide, "4. Compare models", "Benchmark Ridge Regression against Random Forest and HistGradientBoosting on log(price).", 672, 376, 520, ORANGE, 108);
  addBulletPanel(
    slide,
    "Why log(price)?",
    [
      "Nightly prices are strongly right-skewed in the raw data.",
      "Modeling log(price) stabilizes variance and reduces the impact of extreme values.",
      "Metrics are translated back to dollars for business interpretation.",
    ],
    84,
    520,
    520,
    148,
    NAVY,
  );
  addBulletPanel(
    slide,
    "Feature set used in the final model",
    [
      "Categorical: neighbourhood_group, room_type",
      "Numeric: minimum_nights, number_of_reviews, reviews_per_month",
      "Numeric: calculated_host_listings_count, availability_365, latitude, longitude",
    ],
    672,
    520,
    520,
    148,
    ORANGE,
  );
  addNote(slide, "Walk through the pipeline quickly and keep the emphasis on why these choices are reasonable for host pricing support.", ["local_analysis"]);
}

async function slide8(presentation, summary, d, total) {
  const slide = presentation.slides.add();
  slide.background.fill = PAPER;
  addChrome(slide, 8, "Results", total);
  addTitle(
    slide,
    "Tree-based models deliver the strongest pricing benchmark",
    "Gradient boosting and random forest both beat the linear baseline, with gradient boosting offering the best overall fit.",
  );
  addShape(slide, "roundRect", 74, 226, 700, 388, WHITE, CLOUD, 1.2);
  await addImage(slide, path.join(FIG_DIR, "model_mae.png"), 94, 246, 660, 348, "contain");
  addMetricCard(slide, "Gradient Boosting", "Best-performing model", "HistGradientBoosting on log(price)", 814, 244, 320, TEAL);
  addMetricCard(slide, fmtDollar(d.bestModel.mae_usd, 2), "Mean absolute error", "Average absolute pricing error", 814, 384, 320, BLUE);
  addMetricCard(slide, fmtDollar(d.bestModel.rmse_usd, 2), "RMSE", "Penalizes larger misses", 814, 524, 152, ORANGE);
  addMetricCard(slide, fmtPct(d.bestModel.r2_log_price * 100, 1), "R² on log(price)", "Explained variance", 982, 524, 152, NAVY);
  addText(slide, `Compared with Ridge Regression, the best model cuts MAE by about ${fmtDollar(d.linearModel.mae_usd - d.bestModel.mae_usd, 2)} while preserving a transparent feature set.`, 814, 664, 320, 20, {
    size: 10,
    color: SLATE,
    face: BODY_FACE,
    checkFit: false,
  });
  addNote(slide, "Describe the result as decision-support quality rather than perfect prediction; that sounds more credible and business-ready.", ["local_analysis"]);
}

async function slide9(presentation, summary, d, total) {
  const slide = presentation.slides.add();
  slide.background.fill = PAPER;
  addChrome(slide, 9, "Price Drivers", total);
  addTitle(
    slide,
    "What actually drives price in this dataset",
    "Permutation importance from the random forest highlights the signals with the biggest impact on predictive power.",
  );
  addShape(slide, "roundRect", 74, 228, 642, 382, WHITE, CLOUD, 1.2);
  await addImage(slide, path.join(FIG_DIR, "feature_importance.png"), 92, 246, 606, 346, "contain");
  addCard(slide, "Room type dominates", "Entire homes, private rooms, and shared rooms occupy different pricing tiers, making room type the single strongest predictor.", 748, 220, 458, 144, BLUE);
  addCard(slide, "Micro-location matters", "Longitude and latitude matter more than the coarse borough label alone, which means hosts should benchmark nearby listings, not borough averages.", 748, 376, 458, 144, TEAL);
  addCard(slide, "Reviews help less than expected", "Review counts and monthly review activity add some signal, but they are weaker than product format, location, availability, and minimum-stay policy.", 748, 532, 458, 144, ORANGE);
  addNote(slide, "Connect this slide back to the exploratory findings and to the host pricing playbook.", ["mdpi_reviews", "location_study", "local_analysis"]);
}

async function slide10(presentation, summary, d, total) {
  const slide = presentation.slides.add();
  slide.background.fill = PAPER;
  addChrome(slide, 10, "Managerial Implications", total);
  addTitle(
    slide,
    "How a host or property manager can use these findings",
    "The model is most useful as a disciplined starting point for pricing decisions, not as an autopilot replacement for judgment.",
  );
  addCard(slide, "Segment by room type first", "Benchmark an entire home against other entire homes before comparing any other feature. Mixed-type comp sets will distort price expectations.", 74, 234, 540, 148, BLUE);
  addCard(slide, "Use local rather than borough-wide comps", "Micro-location is stronger than borough category, so pricing should start with nearby listings that share similar access and neighborhood context.", 640, 234, 566, 148, TEAL);
  addCard(slide, "Adjust for policy choices", "Availability and minimum-night requirements influence price, so hosts should coordinate pricing with stay restrictions instead of treating them separately.", 74, 404, 540, 148, ORANGE);
  addCard(slide, "Treat the model as a pricing benchmark", "Use the predicted price as a baseline, then adjust for special events, seasonality, cleaning strategy, and occupancy goals that the 2019 dataset does not capture.", 640, 404, 566, 148, GOLD);
  addShape(slide, "roundRect", 74, 586, 1132, 84, NAVY, TRANSPARENT, 0);
  addText(slide, "Business value: a host-facing pricing tool built on these signals can reduce guesswork, standardize pricing decisions across portfolios, and surface listings that deserve manual repricing.", 108, 608, 1060, 36, {
    size: 21,
    color: WHITE,
    face: TITLE_FACE,
    bold: true,
  });
  addNote(slide, "Keep the managerial implications concrete and operational: pricing workflow, benchmark creation, and portfolio governance.", ["location_study", "local_analysis"]);
}

async function slide11(presentation, summary, d, total) {
  const slide = presentation.slides.add();
  slide.background.fill = PAPER;
  addChrome(slide, 11, "Limitations and Next Steps", total);
  addTitle(
    slide,
    "Limitations, future improvements, and closing takeaway",
    "The final recommendation is strongest when the dataset limits are stated openly.",
  );
  addBulletPanel(
    slide,
    "Current limitations",
    [
      "The dataset is a 2019 snapshot, so it does not capture post-pandemic demand shifts or current NYC regulation changes.",
      "The model uses listing metadata only and excludes listing photos, description text, calendar seasonality, and event effects.",
      "The target is price, not revenue or occupancy, so profitability trade-offs still require manager judgment.",
    ],
    74,
    238,
    548,
    232,
    NAVY,
  );
  addBulletPanel(
    slide,
    "Next steps",
    [
      "Integrate richer time-based data to model seasonal and event-driven demand.",
      "Add text or image features only after proving that the structured baseline is worthwhile.",
      "Extend the tool from price prediction to revenue optimization by combining price with occupancy outcomes.",
    ],
    658,
    238,
    548,
    232,
    ORANGE,
  );
  addShape(slide, "roundRect", 74, 500, 1132, 148, "#16324FEA", TRANSPARENT, 0);
  addText(slide, "Closing takeaway", 104, 534, 180, 20, {
    size: 12,
    color: "#FAD9CC",
    bold: true,
    face: MONO_FACE,
    checkFit: false,
  });
  addText(slide, `A structured-data pricing model already captures meaningful NYC Airbnb price variation. That makes it a practical starting point for smarter host pricing, especially when paired with local comp checks and manager judgment.`, 104, 562, 1002, 44, {
    size: 19,
    color: WHITE,
    face: TITLE_FACE,
    bold: true,
  });
  addText(slide, "Thank you", 1078, 664, 118, 18, {
    size: 11,
    color: SLATE,
    face: MONO_FACE,
    align: "right",
    checkFit: false,
  });
  addNote(slide, "End by sounding realistic rather than overclaiming. The presentation is stronger if the limits are acknowledged clearly.", ["ai_neighborhoods", "local_analysis"]);
}

async function createDeck() {
  await ensureDirs();
  const summary = JSON.parse(await fs.readFile(SUMMARY_PATH, "utf8"));
  const d = derive(summary);
  const total = 11;
  const presentation = Presentation.create({ slideSize: { width: W, height: H } });
  await slide1(presentation, summary, d, total);
  await slide2(presentation, summary, d, total);
  await slide3(presentation, summary, d, total);
  await slide4(presentation, summary, d, total);
  await slide5(presentation, summary, d, total);
  await slide6(presentation, summary, d, total);
  await slide7(presentation, summary, d, total);
  await slide8(presentation, summary, d, total);
  await slide9(presentation, summary, d, total);
  await slide10(presentation, summary, d, total);
  await slide11(presentation, summary, d, total);
  return presentation;
}

async function saveBlobToFile(blob, filePathOut) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  await fs.writeFile(filePathOut, bytes);
}

async function verifyAndExport(presentation) {
  await ensureDirs();
  for (let idx = 0; idx < presentation.slides.items.length; idx += 1) {
    const slide = presentation.slides.items[idx];
    const preview = await presentation.export({ slide, format: "png", scale: 1 });
    const previewPath = path.join(PREVIEW_DIR, `slide-${String(idx + 1).padStart(2, "0")}.png`);
    await saveBlobToFile(preview, previewPath);
  }
  const pptxBlob = await PresentationFile.exportPptx(presentation);
  await pptxBlob.save(PPTX_PATH);
  return PPTX_PATH;
}

const presentation = await createDeck();
const result = await verifyAndExport(presentation);
console.log(result);
